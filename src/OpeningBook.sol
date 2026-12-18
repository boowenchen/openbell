// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;
import {CurveBook} from "callbook/src/CurveBook.sol";
import {State,Batch} from "callbook/src/Clearing.sol";
import {FHE,euint64} from "@fhevm/solidity/lib/FHE.sol";
import {SafeERC20,IERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {Policy,Phase} from "./Policy.sol";
import {OpenFour,OF,IOpenFourCore,IOpenFourVault,IOpenFourCurveModule} from "./OpenFour.sol";
import {LotWrapper,ConfidentialWBNB} from "./LotWrapper.sol";

contract OpeningBook is CurveBook {
    using SafeERC20 for IERC20;
    address private immutable registry;
    IOpenFourCore public immutable core;
    ConfidentialWBNB public immutable currency;
    IERC20 private constant W=IERC20(Policy.WBNB);
    address public token;
    address public curve;
    address public vault;
    uint256 public creationBlock;
    uint64 public opensAt;
    bool private executing;
    uint256 public spentWei;
    event Bought(uint64 lots,uint256 weiPaid,uint64 quoteCharged,uint256 dustWei);

    constructor(IOpenFourCore core_,ConfidentialWBNB currency_){
        registry=msg.sender;
        core=core_;
        currency=currency_;
        current=type(uint64).max; // lock implementation
    }

    function initialize(OF.RuntimeConfig calldata c, Policy.Params calldata p,address wrapper,address payer,uint64[] calldata table)
        external payable nonReentrant
    {
        if(msg.sender!=registry || current!=0 || payer==address(0)) revert InvalidConfig();
        token=c.token;
        curve=c.curveModule;
        vault=c.vault;
        creationBlock=c.createBlock;
        opensAt=uint64(block.timestamp)+p.preparation;
        uint64[] memory grid=new uint64[](32);
        uint256 initial=IOpenFourCurveModule(curve).getInitialPrice()*Policy.LOT/1 ether/Policy.UNIT;
        if(initial==0 || initial>MAX_PRICE) revert InvalidConfig();
        grid[0]=uint64(initial);
        for(uint256 i=1;i<32;i++) grid[i]=(grid[i-1]*11+9)/10;
        _curve(Launch(address(currency),wrapper,grid,uint64(p.preparation)+p.window,Policy.TIMEOUT),table);
        sponsor=payer;
    }

    function _roll() internal view override {
        if(block.timestamp<opensAt || batches[1].state==State.ABORTING) revert WrongState();
    }

    /// After expiry trading resumes even if a burn proof is pending. Refund claims
    /// still require the actual engine state REFUNDING.
    function phase() external view returns(Phase){
        Batch storage b=batches[1];
        State st=b.state;
        if(st==State.NONE) return Phase.UNREGISTERED;
        if(st==State.SETTLED) return Phase.EXECUTED;
        if(st==State.REFUNDING || block.timestamp>uint256(b.closeAt)+deadline) return Phase.REFUNDING;
        if(executing) return Phase.EXECUTING;
        if(st==State.OPEN){
            if(block.timestamp<opensAt) return Phase.PREPARING;
            return block.timestamp<=b.closeAt?Phase.OPEN:Phase.CLEARING;
        }
        if(st==State.CLEARING) return Phase.CLEARING;
        if(st==State.DECRYPTING) return Phase.DECRYPTING;
        if(st==State.PRICED) return Phase.PRICED;
        if(st==State.UNWRAP_REQUESTED) return Phase.UNWRAP_REQUESTED;
        if(st==State.UNWRAPPED) return Phase.UNWRAPPED;
        return Phase.ABORTING;
    }

    function quoteWei(uint64 lots) public view returns(uint256){
        return OpenFour.cost(core,token,curve,vault,Policy.PID,creationBlock,lots);
    }

    function _quote(uint64 lots) internal view override returns(uint256){
        return (quoteWei(lots)+Policy.UNIT-1)/Policy.UNIT;
    }

    function _verifyLevel(uint64 n,uint64 price) internal view override {
        if(n>Policy.CAP || _quote(n)>uint256(n)*price ||
           (n<Policy.CAP && _quote(n+1)<=uint256(n+1)*price)) revert InvalidConfig();
    }

    // LaunchBook requires the same unwrap amount on both calls. Reserve the
    // ceiling, signal recovery on failed reprice and install actual cost in _execute.
    function _cost(uint64 lots,uint64 price) internal view override returns(uint256){
        uint256 ceiling=uint256(lots)*price;
        if(IOpenFourVault(vault).remainingForSale()<=uint256(lots)*Policy.LOT) return 0;
        try this.quoteWei(lots) returns(uint256 gross){
            if(gross==0 || gross>ceiling*Policy.UNIT) return 0;
            return ceiling;
        } catch {return 0;}
    }

    function _requestUnwrap(uint64 amount) internal override returns(bytes32){
        euint64 value=FHE.asEuint64(amount);
        FHE.allowTransient(value,address(currency));
        return currency.unwrap(address(this),address(this),value);
    }
    function _finalizeUnwrap(bytes32 request,uint64 amount,bytes calldata proof) internal override {
        if(currency.unwrapRequester(request)!=address(0)) currency.finalizeUnwrap(request,amount,proof);
        if(W.balanceOf(address(this))<amount*Policy.UNIT) revert InvalidConfig();
    }
    function _rewrap(uint64 amount) internal override {
        if(amount==0) return;
        W.forceApprove(address(currency),amount*Policy.UNIT);
        currency.wrap(address(this),amount*Policy.UNIT);
    }
    function _execute(uint64 lots,uint64 ceiling) internal override {
        uint256 gross=quoteWei(lots);
        uint256 amount=lots*Policy.LOT;
        IERC20 asset=IERC20(token);
        uint256 beforeW=W.balanceOf(address(this));
        uint256 beforeT=asset.balanceOf(address(this));
        uint256 inventory=IOpenFourVault(vault).remainingForSale();
        if(inventory<=amount || gross>ceiling*Policy.UNIT) revert InvalidConfig();
        W.forceApprove(address(core),gross);
        executing=true;
        core.buy(token,amount,gross,0,"");
        executing=false;
        if(beforeW-W.balanceOf(address(this))!=gross || asset.balanceOf(address(this))-beforeT!=amount ||
           inventory-IOpenFourVault(vault).remainingForSale()!=amount) revert InvalidConfig();
        uint256 held=asset.balanceOf(address(base));
        asset.forceApprove(address(base),amount);
        LotWrapper(address(base)).wrap(address(this),amount);
        if(asset.balanceOf(address(base))-held!=amount) revert InvalidConfig();
        uint64 charged=uint64((gross+Policy.UNIT-1)/Policy.UNIT);
        batches[1].cost=charged;
        spentWei=gross;
        _rewrap(ceiling-charged);
        uint256 dust=charged*Policy.UNIT-gross;
        if(dust!=0) W.safeTransfer(sponsor,dust);
        emit Bought(lots,gross,charged,dust);
    }
}

