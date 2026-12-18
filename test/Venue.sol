// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;
import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {Clones} from "@openzeppelin/contracts/proxy/Clones.sol";
import {Policy,OF,SealedOpenTradeModule} from "../src/OpeningAuction.sol";

contract Coin is ERC20 {
    constructor() ERC20("Asset","A") {}
    function deposit() external payable {_mint(msg.sender,msg.value);}
    function mint(address to,uint256 n) external {_mint(to,n);}
}

contract Venue {
    mapping(address=>OF.RuntimeConfig) private configs;
    mapping(address=>uint256) public sold;
    address public wrappedNative=Policy.WBNB;
    address public feeRouter=address(this);
    address public gateImpl=address(new SealedOpenTradeModule());
    uint256 public faults;
    uint256 public refundWei;
    function fault(uint256 f) external {faults=f;}
    function setRefund(uint256 r) external {refundWei=r;}
    function createToken(bytes calldata data,bytes calldata) external payable returns(address token){
        OF.CreateTokenArgs memory a=abi.decode(data,(OF.CreateTokenArgs));
        token=address(new Coin());
        OF.RuntimeConfig storage c=configs[token];
        c.token=token;
        c.creator=msg.sender;
        c.presetId=a.presetId;
        c.exists=true;
        c.saleAmount=Policy.SALE;
        c.maxSupply=Policy.MAX_SUPPLY;
        c.raiseAmount=Policy.RAISE;
        c.quoteAsset=Policy.WBNB;
        c.curveModule=address(this);
        c.vault=address(new Vault(this,token));
        c.tradeModule=Clones.clone(gateImpl);
        SealedOpenTradeModule(c.tradeModule).init(token,address(this),a.initParams.tradeParams,"1.0.0");
        if(refundWei!=0){
            uint256 r=refundWei;
            refundWei=0;
            (bool ok,)=msg.sender.call{value:r}("");
            require(ok);
        }
    }
    function tokens(address token) external view {
        bytes memory result=abi.encode(configs[token]);
        assembly ("memory-safe") {return(add(result,64),sub(mload(result),32))}
    }
    function getInitialPrice() external pure returns(uint256){return 2_000_000;}
    function price(uint256 t) public pure returns(uint256){return t*(200+10*t)*Policy.UNIT-123;}
    function evaluate(OF.CurveContext calldata a) external pure returns(OF.CurveResult memory){
        return OF.CurveResult(true,price(a.amount/Policy.LOT),a.amount,"");
    }
    function previewDistribution(uint256,uint256,OF.FeeTier[] calldata,bool,uint256) external pure returns(uint256,uint256,uint256){
        return(0,0,0);
    }
    function buy(address token,uint256 amount,uint256 cap,uint256,bytes calldata) external payable {
        OF.TradeContext memory ctx;
        ctx.isBuy=true;
        ctx.token=token;
        ctx.trader=msg.sender;
        require(SealedOpenTradeModule(configs[token].tradeModule).evaluate(ctx).allowed);
        uint256 cost=price(amount/Policy.LOT);
        require(cost<=cap);
        Coin(Policy.WBNB).transferFrom(msg.sender,address(this),cost-(faults==1?1:0));
        sold[token]+=amount-(faults==2?1:0);
        Coin(token).mint(msg.sender,amount-(faults==3?1:0));
    }
}

contract Vault {
    Venue immutable venue;
    address immutable token;
    constructor(Venue v,address t){venue=v;token=t;}
    function remainingForSale() external view returns(uint256){return Policy.SALE-venue.sold(token);}
    function totalRaised() external pure returns(uint256){return 0;}
}
