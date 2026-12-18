// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {StdFhevmChains} from "@fhevm/forge/StdFhevmChains.sol";
import {console2} from "forge-std/console2.sol";
import {Flow, OpeningAuction, OpeningBook, ConfidentialWBNB, Policy, Phase, OF, IOpenFourCore, IOpenFourVault, IERC20} from "./Flow.sol";
import {ForkTools, OpenFour, IOpenFourCurveModule} from "./ForkTools.sol";
import {Install} from "../script/Deploy.s.sol";

/// Full opening call auction lifecycle against our fork-deployed OpenFour Core on chain 97.
contract ForkTest is Flow {
    uint256 private nonceBase = 900_000;

    function setUp() public override {
        super.setUp();
        StdFhevmChains.FhevmChain memory chain = getFhevmChain("bnb_smart_chain_testnet");
        chain.rpcUrl = vm.envOr("FORK_RPC", string("http://127.0.0.1:8551"));
        fhevm.createSelectFork(chain);
        assertEq(block.chainid, 97, "expected BSC testnet chain 97");
        disableHCULimits();

        core = ForkTools.core();
        address owner = ForkTools.owner();
        vm.deal(owner, 10 ether);
        vm.startPrank(owner);
        Install.Deployed memory d = Install.deploy(core, owner);
        vm.stopPrank();
        auction = d.auction;
        currency = d.currency;
        launcher = auction.launcher();

        // Compute the exact 32-level supply table N_0..N_31 from the live bondingV1 curve + FeeRouter.
        uint256 snap = fhevm.snapshotState();
        (bytes memory probeArgs, bytes memory probeSig) = ForkTools.signed(address(this), address(0), 777_001);
        address probeToken = core.createToken(probeArgs, probeSig);
        OF.RuntimeConfig memory cfg = OpenFour.config(core, probeToken);
        uint256 initial = IOpenFourCurveModule(cfg.curveModule).getInitialPrice() * Policy.LOT / 1 ether / Policy.UNIT;
        uint64[] memory grid = new uint64[](32);
        grid[0] = uint64(initial);
        for (uint256 i = 1; i < 32; ++i) grid[i] = (grid[i - 1] * 11 + 9) / 10;

        uint64[] memory computed = new uint64[](32);
        uint64 n = 0;
        for (uint256 k = 0; k < 32; ++k) {
            while (n < Policy.CAP) {
                uint256 nextGross = OpenFour.cost(core, probeToken, cfg.curveModule, cfg.vault, Policy.PID, cfg.createBlock, n + 1);
                uint256 nextUnits = (nextGross + Policy.UNIT - 1) / Policy.UNIT;
                if (nextUnits <= uint256(n + 1) * grid[k]) {
                    n++;
                } else {
                    break;
                }
            }
            computed[k] = n;
        }
        assertTrue(fhevm.revertToState(snap));
        for (uint256 k = 0; k < 32; ++k) table.push(computed[k]);

        b = _create(1);
    }

    function _args(uint256 id) internal view override returns (bytes memory, bytes memory) {
        return ForkTools.signed(address(launcher), address(auction), nonceBase + id);
    }

    function test_forkGateBlocksAllNonAuctionTradesUntilOpen() public {
        address trader = _user(401);
        vm.deal(trader, 2 ether);
        address t = b.token();

        // PREPARING
        _phase(Phase.PREPARING);
        vm.startPrank(trader);
        w.deposit{value: 0.2 ether}();
        w.approve(address(core), type(uint256).max);
        vm.expectRevert();
        core.buy(t, Policy.LOT, 0.2 ether, 0, "");
        vm.expectRevert();
        core.buyByBudget(t, 0.01 ether, 0, 0, "");
        vm.stopPrank();

        // OPEN
        vm.warp(b.opensAt());
        _phase(Phase.OPEN);
        vm.prank(trader);
        vm.expectRevert();
        core.buy(t, Policy.LOT, 0.2 ether, 0, "");

        // CLEARING -> DECRYPTING -> PRICED -> UNWRAP_REQUESTED -> UNWRAPPED
        _orders(5, 20, 8);
        _clear();
        _phase(Phase.DECRYPTING);
        vm.prank(trader);
        vm.expectRevert();
        core.buy(t, Policy.LOT, 0.2 ether, 0, "");

        _settle();
        _phase(Phase.PRICED);
        vm.prank(trader);
        vm.expectRevert();
        core.buy(t, Policy.LOT, 0.2 ether, 0, "");

        _burn();
        _phase(Phase.UNWRAP_REQUESTED);
        vm.prank(trader);
        vm.expectRevert();
        core.buy(t, Policy.LOT, 0.2 ether, 0, "");

        _finish();
        _phase(Phase.UNWRAPPED);
        vm.prank(trader);
        vm.expectRevert();
        core.buy(t, Policy.LOT, 0.2 ether, 0, "");

        // Execute succeeds; normal trading resumes
        _success();
    }

    function test_forkNormalTradingResumesBuyAndSellAfterExecution() public {
        _unwrapped();
        _success();
        _phase(Phase.EXECUTED);

        address t = b.token();
        address trader = _user(402);
        vm.deal(trader, 2 ether);
        vm.startPrank(trader);
        w.deposit{value: 0.2 ether}();
        w.approve(address(core), type(uint256).max);

        // Normal buy resumes on OpenFour Core
        uint256 wBefore = w.balanceOf(trader);
        core.buy(t, Policy.LOT, 0.2 ether, 0, "");
        uint256 tokBal = IERC20(t).balanceOf(trader);
        assertEq(tokBal, Policy.LOT, "post-auction buy exact amount");
        assertGt(wBefore - w.balanceOf(trader), 0, "post-auction buy spent WBNB");

        // Normal sell resumes on OpenFour Core (Core unwraps WBNB quote and pays native BNB to seller)
        IERC20(t).approve(address(core), tokBal);
        uint256 bnbBeforeSell = trader.balance;
        core.sell(t, tokBal / 2, 0, 0, "");
        assertEq(IERC20(t).balanceOf(trader), tokBal / 2, "post-auction sell token delta");
        assertGt(trader.balance, bnbBeforeSell, "post-auction sell received native BNB");
        vm.stopPrank();
    }

    function test_forkNormalTradingResumesAfterRefund() public {
        // Trigger failure (< 3 funded orders) -> REFUNDING
        _orders(2, 10, 5);
        _clear();
        _settle();
        _refund();
        _phase(Phase.REFUNDING);

        // Normal buy & sell on OpenFour Core resume immediately
        address t = b.token();
        address trader = _user(403);
        vm.deal(trader, 2 ether);
        vm.startPrank(trader);
        w.deposit{value: 0.2 ether}();
        w.approve(address(core), type(uint256).max);
        core.buy(t, Policy.LOT, 0.2 ether, 0, "");
        assertEq(IERC20(t).balanceOf(trader), Policy.LOT);
        IERC20(t).approve(address(core), Policy.LOT);
        uint256 bnbBefore = trader.balance;
        core.sell(t, Policy.LOT, 0, 0, "");
        assertEq(IERC20(t).balanceOf(trader), 0);
        assertGt(trader.balance, bnbBefore);
        vm.stopPrank();
    }

    function test_forkLogSupplyTableAndRegisterGas() public {
        for (uint256 k = 0; k < 32; ++k) {
            console2.log("N_k", k, b.prices(1)[k], table[k]);
        }
        assertEq(table[0], 0);
        assertEq(table[31], Policy.CAP);
        OpeningBook second = _create(777);
        assertEq(auction.book(second.token()), address(second));
    }
}
