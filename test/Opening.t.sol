// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;
import {Flow,OpeningAuction,OpeningBook,ConfidentialWBNB,Policy,Phase,OF,IOpenFourCore,LotWrapper} from "./Flow.sol";
import {PublicDisclosureDisabled} from "../src/LotWrapper.sol";
import {CallbookBook} from "callbook/src/CallbookBook.sol";
import {State} from "callbook/src/Clearing.sol";
import {Receipt as OrderReceipt} from "callbook/src/Orders.sol";
import {Venue,Coin} from "./Venue.sol";

contract OpeningTest is Flow {
    Venue venue;
    function setUp() public override {
        super.setUp();
        disableHCULimits();
        vm.etch(Policy.WBNB,address(new Coin()).code);
        venue=new Venue();
        core=IOpenFourCore(address(venue));
        currency=new ConfidentialWBNB();
        auction=new OpeningAuction(core,currency);
        launcher=auction.launcher();
        uint64 price=200;
        for(uint256 i;i<32;i++){
            uint64 n=(price-200)/10;
            table.push(n>Policy.CAP?Policy.CAP:n);
            price=(price*11+9)/10;
        }
        b=_create(1);
    }
    function _args(uint256 id) internal view override returns(bytes memory,bytes memory){
        OF.CreateTokenArgs memory a;
        a.requestId=id;a.presetId=Policy.PID;
        a.initParams.tradeParams=abi.encode(Policy.Params(60,120,address(auction)));
        return(abi.encode(a),bytes(""));
    }
    function test_rejectNonExactExecution() public {
        _unwrapped();
        for(uint256 i=1;i<=3;i++){
            venue.fault(i);
            vm.expectRevert();b.execute();
            _phase(Phase.UNWRAPPED);
            assertEq(w.balanceOf(address(b)),b.cost()*Policy.UNIT);
            assertEq(venue.sold(b.token()),0);
        }
        venue.fault(0);_success();
    }
    function test_rateAndLotRemainder() public {
        LotWrapper lots=LotWrapper(address(b.base()));
        assertEq(lots.rate(),Policy.LOT);
        assertEq(lots.decimals(),0);
        assertEq(currency.rate(),Policy.UNIT);
        Coin asset=Coin(b.token());
        asset.mint(address(this),Policy.LOT+1);
        asset.approve(address(lots),Policy.LOT+1);
        lots.wrap(address(this),Policy.LOT+1);
        assertEq(asset.balanceOf(address(this)),1);
        assertEq(_balance(lots.confidentialBalanceOf(address(this))),1);
    }
    function test_noReinitializationOrDuplicateRegistration() public {
        assertEq(uint8(auction.phase(address(123))),uint8(Phase.UNREGISTERED));
        address token=b.token();
        vm.expectRevert();auction.register{value:BOND}(token,table);
        OF.RuntimeConfig memory c;Policy.Params memory p;
        vm.expectRevert();b.initialize{value:BOND}(c,p,token,address(this),table);
        OpeningBook impl=auction.implementation();
        vm.expectRevert();impl.initialize{value:BOND}(c,p,token,address(this),table);
    }
    function test_registrationBoundaries() public {
        (bytes memory args,bytes memory sig)=_args(2);
        uint64[] memory bad=table;
        bad[31]=Policy.CAP+1;
        vm.expectRevert();launcher.launch{value:BOND}(args,sig,bad);
        bad[31]=Policy.CAP-1;
        vm.expectRevert();launcher.launch{value:BOND}(args,sig,bad);
        bad[31]=Policy.CAP;
        bad[1]--;
        vm.expectRevert();launcher.launch{value:BOND}(args,sig,bad);
        vm.expectRevert();launcher.launch{value:BOND-1}(args,sig,table);
        OF.CreateTokenArgs memory a=abi.decode(args,(OF.CreateTokenArgs));
        a.antiSniperEnabled=true;
        vm.expectRevert();launcher.launch{value:BOND}(abi.encode(a),sig,table);
        a.antiSniperEnabled=false;a.presaleQuote=1;
        vm.expectRevert();launcher.launch{value:BOND}(abi.encode(a),sig,table);
    }
    function test_inclusiveWindow() public {
        _money(0,CASH);
        vm.warp(b.opensAt());_submit(0,1,1,false);
        vm.warp(_close());_submit(0,1,1,false);
        vm.expectRevert();b.clearStep(1);
        vm.warp(_close()+1);_submit(0,1,1,true);
    }
    function test_onlyCreatorCanRegister() public {
        (bytes memory args,bytes memory sig)=_args(99);
        address token=core.createToken(args,sig);
        assertEq(uint8(auction.phase(token)),uint8(Phase.UNREGISTERED));
        address stranger=_user(777);
        vm.deal(stranger,1 ether);
        vm.prank(stranger);
        vm.expectRevert();
        auction.register{value:BOND}(token,table);
        address inst=auction.register{value:BOND}(token,table);
        assertEq(auction.book(token),inst);
        assertEq(OpeningBook(inst).sponsor(),address(this));
    }
    function test_discloseViewer() public {
        _unwrapped();
        address viewer=_user(999);
        vm.prank(_user(0));
        b.disclose(0,viewer);
        _success();
        vm.prank(_user(1));
        b.disclose(1,viewer);
    }
    function test_postSettlementBuyResumes() public {
        _unwrapped();
        _success();
        address trader=_user(50);
        vm.deal(trader,1 ether);
        vm.startPrank(trader);
        w.deposit{value:0.1 ether}();
        w.approve(address(core),0.1 ether);
        core.buy(b.token(),Policy.LOT,0.1 ether,0,"");
        vm.stopPrank();
        assertEq(Coin(b.token()).balanceOf(trader),Policy.LOT);
    }
    function test_hcuFullProfile() public {
        _orders(5,20,8);
        _meter("submitBuy");
        vm.warp(_close()+1);
        for(uint256 j;j<6;j++){
            _step();
            _meter(string.concat("clearStep_",vm.toString(j)));
        }
        _settle();
        _burn();
        _finish();
        _success();
        // Also measure refund HCU on a fresh token
        OpeningBook other=_create(501);
        b=other;
        _orders(2,10,5);
        _clear();
        _settle();
        resetHCU();
        b.claimRefund(0);
        _meter("claimRefund");
    }
    function test_ob01_viewerCannotPubliclyDiscloseEscrowOrLots() public {
        _unwrapped();
        address viewer=_user(998);
        vm.prank(_user(0));
        b.disclose(0,viewer);
        OrderReceipt memory r=b.receipt(0);
        // OB-01 regression: disclosed EOA viewer cannot escalate escrow handle to global public decryption.
        vm.prank(viewer);
        vm.expectRevert(PublicDisclosureDisabled.selector);
        currency.requestDiscloseEncryptedAmount(r.escrow);
        _success();
        r=b.receipt(0);
        LotWrapper lots=LotWrapper(address(b.base()));
        vm.prank(viewer);
        vm.expectRevert(PublicDisclosureDisabled.selector);
        lots.requestDiscloseEncryptedAmount(r.fill);
    }
    function test_ob03_launcherForwardsCoreExcessRefundAndRejectsDirectEth() public {
        // Direct unsolicited BNB transfers to OpeningLauncher are rejected outside launch().
        (bool directOk,)=address(launcher).call{value:1e15}("");
        assertFalse(directOk);
        // When OpenFour Core refunds excess createFee BNB during launch(), OpeningLauncher forwards it to msg.sender.
        OF.CreateTokenArgs memory a;
        a.requestId=303;a.presetId=Policy.PID;a.createFee=2e15;
        a.initParams.tradeParams=abi.encode(Policy.Params(60,120,address(auction)));
        address caller=_user(303);
        vm.deal(caller,1 ether);
        venue.setRefund(5e14);
        uint256 balBefore=caller.balance;
        vm.prank(caller);
        (address tok,address inst)=launcher.launch{value:a.createFee+BOND}(abi.encode(a),"",table);
        assertEq(auction.book(tok),inst);
        assertEq(OpeningBook(inst).sponsor(),caller);
        assertEq(address(launcher).balance,0);
        assertEq(balBefore-caller.balance,a.createFee+BOND-5e14);
    }
    function test_ob05_abortRevertsWhenAlreadyAborting() public {
        _price();_burn();_expire();
        b.abort(1);
        assertEq(uint8(_state()),uint8(State.ABORTING));
        // OB-05 regression: repeated abort(1) calls while already in State.ABORTING must revert.
        vm.expectRevert(CallbookBook.WrongState.selector);
        b.abort(1);
        _finish();
        _refund();
    }
}
