// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;
import {Clones} from "@openzeppelin/contracts/proxy/Clones.sol";
import {ReentrancyGuardTransient} from "@openzeppelin/contracts/utils/ReentrancyGuardTransient.sol";
import {Policy,Phase,IOpening} from "./Policy.sol";
import {LotWrapper,ConfidentialWBNB} from "./LotWrapper.sol";
import {OpenFour,OF,IOpenFourCore,IOpenFourVault} from "./OpenFour.sol";
import {OpeningLauncher} from "./OpeningLauncher.sol";
import {OpeningBook} from "./OpeningBook.sol";
import {SealedOpenTradeModule} from "./SealedOpenTradeModule.sol";

/// Single public registry. Assets and permissions are isolated by (book(token), batch 1).
contract OpeningAuction is IOpening, ReentrancyGuardTransient {
    IOpenFourCore public immutable core;
    ConfidentialWBNB public immutable currency;
    OpeningLauncher public immutable launcher;
    OpeningBook public immutable implementation;
    mapping(address => address) public book;
    event Registered(address indexed token,address indexed instance,address wrapper,address payer);

    constructor(IOpenFourCore core_, ConfidentialWBNB currency_){
        require(core_.wrappedNative()==Policy.WBNB && currency_.underlying()==Policy.WBNB && currency_.rate()==Policy.UNIT);
        core=core_;
        currency=currency_;
        launcher=new OpeningLauncher(core_);
        implementation=new OpeningBook(core_,currency_);
    }

    function register(address token,uint64[] calldata table) external payable nonReentrant returns(address instance){
        if(book[token]!=address(0) || token==address(0)) revert Policy.InvalidParams();
        OF.RuntimeConfig memory c=OpenFour.config(core,token);
        if(!c.exists || c.paused || c.token!=token || c.creator!=msg.sender || c.presetId!=Policy.PID ||
           c.quoteAsset!=Policy.WBNB || c.antiSniperEnabled || c.customData!=address(0) ||
           c.maxSupply!=Policy.MAX_SUPPLY || c.saleAmount!=Policy.SALE || c.raiseAmount!=Policy.RAISE ||
           IOpenFourVault(c.vault).remainingForSale()!=Policy.SALE || IOpenFourVault(c.vault).totalRaised()!=0)
           revert Policy.InvalidParams();
        SealedOpenTradeModule gate=SealedOpenTradeModule(c.tradeModule);
        Policy.Params memory p=Policy.params(gate.getInitParams());
        if(p.auction!=address(this) || gate.boundToken()!=token || gate.fourCore()!=address(core)) revert Policy.InvalidParams();
        address payer=msg.sender==address(launcher)?launcher.payer():msg.sender;
        instance=Clones.clone(address(implementation));
        LotWrapper wrapper=new LotWrapper(token);
        OpeningBook(instance).initialize{value:msg.value}(c,p,address(wrapper),payer,table);
        book[token]=instance;
        emit Registered(token,instance,address(wrapper),payer);
    }

    function phase(address token) external view returns(Phase){
        address instance=book[token];
        return instance==address(0)?Phase.UNREGISTERED:OpeningBook(instance).phase();
    }
}
