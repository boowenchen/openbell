// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {Test} from "forge-std/Test.sol";
import {Clones} from "@openzeppelin/contracts/proxy/Clones.sol";
import {Initializable} from "@openzeppelin/contracts/proxy/utils/Initializable.sol";
import {OpenFourTypes as OF, ModuleEncodeSchema} from "oft/libraries/OpenFourTypes.sol";
import {IOpening, Phase, Policy} from "../src/Policy.sol";
import {SealedOpenTradeModule as Gate} from "../src/SealedOpenTradeModule.sol";
import {SealedOpenPresetValidator as Validator} from "../src/SealedOpenPresetValidator.sol";

contract OpeningView is IOpening {
    mapping(address => Phase) public phase;
    mapping(address => address) public book;

    function set(address token, Phase state, address buyer) external {
        phase[token] = state;
        book[token] = buyer;
    }
}

contract GateTest is Test {
    address constant TOKEN = address(0xBABE);
    address constant BUYER = address(0xB00C);
    address constant OTHER = address(0xDEAD);
    Gate implementation;
    Gate gate;
    Validator validator;
    OpeningView auction;
    bytes config;

    function setUp() public {
        auction = new OpeningView();
        config = abi.encode(uint32(60), uint32(120), address(auction));
        validator = new Validator(address(auction));
        implementation = new Gate();
        gate = Gate(Clones.clone(address(implementation)));
        gate.init(TOKEN, address(this), config, "1.2.3");
    }

    function testLockedImplementationAndSingleInit() public {
        vm.expectRevert(Initializable.InvalidInitialization.selector);
        implementation.init(TOKEN, address(this), config, "1");
        vm.expectRevert(Initializable.InvalidInitialization.selector);
        gate.init(OTHER, address(this), config, "2");
        assertEq(gate.boundToken(), TOKEN);
        assertEq(gate.fourCore(), address(this));
        assertEq(gate.getInitParams(), config);
    }

    function testZeroBindingsAndInvalidParameters() public {
        Gate fresh = Gate(Clones.clone(address(implementation)));
        vm.expectRevert(Gate.InvalidBinding.selector);
        fresh.init(address(0), address(this), config, "1");
        vm.expectRevert(Gate.InvalidBinding.selector);
        fresh.init(TOKEN, address(0), config, "1");
        vm.expectRevert();
        fresh.init(TOKEN, address(this), abi.encode(60, 120, address(0)), "1");
        vm.expectRevert();
        fresh.init(TOKEN, address(this), abi.encode(60, 120, OTHER), "1");
        vm.expectRevert();
        fresh.init(TOKEN, address(this), abi.encode(0, 120, auction), "1");
        vm.expectRevert();
        fresh.init(TOKEN, address(this), abi.encode(60, 3601, auction), "1");
        vm.expectRevert();
        fresh.init(TOKEN, address(this), bytes.concat(config, hex"00"), "1");
    }

    function testDescriptorAndFlatSchema() public view {
        (bytes8 tagId, string memory tag, string memory version) = gate.descriptor();
        assertEq(tag, "module.trade.sealed_open");
        assertEq(tagId, bytes8(keccak256(bytes(tag))));
        assertEq(version, "1.2.3");
        ModuleEncodeSchema memory s = gate.moduleEncodeSchema();
        assertEq(s.kind, "trade");
        assertEq(s.version, 1);
        assertEq(s.params.length, 3);
        assertEq(s.params[0].name, "preparation");
        assertEq(s.params[1].name, "window");
        assertEq(s.params[2].name, "auction");
        assertEq(s.params[2].abiType, "address");
        for (uint256 i; i < 2; ++i) {
            assertEq(s.params[i].abiType, "uint32");
            assertEq(s.params[i].minValue, "30");
            assertEq(s.params[i].maxValue, "3600");
        }
        assertEq(config, abi.encode(Policy.Params(60, 120, address(auction))));
    }

    function _check(Gate target, address token, address trader, bool buy, bool allowed) private view {
        OF.TradeContext memory ctx;
        ctx.token = token;
        ctx.trader = trader;
        ctx.isBuy = buy;
        // No caller-provided timestamp, block number or proof can release the gate.
        ctx.timestamp = type(uint256).max;
        ctx.blockNumber = type(uint256).max;
        ctx.proof = abi.encode(BUYER);
        OF.TradeResult memory r = target.evaluate(ctx);
        assertEq(r.allowed, allowed);
        assertEq(r.minAmount, 0);
        assertEq(r.fees.length, 0);
        if (allowed) {
            assertEq(r.maxAmount, type(uint256).max);
            assertEq(r.revertData.length, 0);
        } else {
            assertEq(r.maxAmount, 0);
            assertEq(r.revertData, abi.encodeWithSelector(Gate.OpeningClosed.selector, token));
        }
    }

    function testEveryPhaseBothDirectionsNoWritesOrFees() public {
        vm.record();
        for (uint8 i; i <= uint8(Phase.REFUNDING); ++i) {
            Phase state = Phase(i);
            auction.set(TOKEN, state, BUYER);
            bool open = state == Phase.EXECUTED || state == Phase.REFUNDING;
            _check(gate, TOKEN, BUYER, true, open || state == Phase.EXECUTING);
            _check(gate, TOKEN, BUYER, false, open);
            _check(gate, TOKEN, OTHER, true, open);
            _check(gate, TOKEN, OTHER, false, open);
        }
        (, bytes32[] memory writes) = vm.accesses(address(gate));
        assertEq(writes.length, 0);
    }

    function testUninitializedAndWrongTokenReject() public {
        auction.set(OTHER, Phase.EXECUTED, BUYER);
        auction.set(TOKEN, Phase.EXECUTED, BUYER);
        _check(gate, OTHER, BUYER, true, false);
        _check(gate, OTHER, OTHER, false, false);
        _check(implementation, TOKEN, OTHER, true, false);
    }

    function testUnavailablePhaseAndBookFailClosed() public {
        auction.set(TOKEN, Phase.EXECUTING, address(0));
        _check(gate, TOKEN, address(0), true, false);
        vm.mockCallRevert(address(auction), abi.encodeCall(IOpening.book, (TOKEN)), hex"12");
        _check(gate, TOKEN, BUYER, true, false);
        vm.mockCallRevert(address(auction), abi.encodeCall(IOpening.phase, (TOKEN)), hex"34");
        _check(gate, TOKEN, BUYER, true, false);
        _check(gate, TOKEN, OTHER, false, false);
    }

    function testMalformedViewResultsFailClosed() public {
        auction.set(TOKEN, Phase.EXECUTING, BUYER);
        vm.mockCall(
            address(auction), abi.encodeCall(IOpening.book, (TOKEN)), abi.encode((1 << 160) | uint256(uint160(BUYER)))
        );
        _check(gate, TOKEN, BUYER, true, false);
        vm.mockCall(
            address(auction), abi.encodeCall(IOpening.phase, (TOKEN)), abi.encode(uint256(256) + uint8(Phase.EXECUTED))
        );
        _check(gate, TOKEN, OTHER, true, false);
        vm.mockCall(address(auction), abi.encodeCall(IOpening.phase, (TOKEN)), hex"09");
        _check(gate, TOKEN, OTHER, true, false);
    }

    function _valid() private view returns (OF.TokenInitParams memory p) {
        p.quoteAsset = Policy.WBNB;
        p.maxSupply = Policy.MAX_SUPPLY;
        p.saleAmount = Policy.SALE;
        p.raiseAmount = Policy.RAISE;
        p.tradeParams = config;
    }

    function _reject(OF.TokenInitParams memory p) private {
        vm.expectRevert();
        validator.validate(Policy.PID, p);
    }

    function testValidatorBindsPresetAndAuction() public {
        vm.expectRevert();
        new Validator(address(0));
        OF.TokenInitParams memory p = _valid();
        validator.validate(Policy.PID, p);
        vm.expectRevert();
        validator.validate(Policy.PID + 1, p);
        p.tradeParams = abi.encode(60, 120, address(this));
        _reject(p);
        p.tradeParams = abi.encode(60, 120, address(0));
        _reject(p);
        p.tradeParams = hex"00";
        _reject(p);
        p.tradeParams = bytes.concat(config, hex"00");
        _reject(p);
    }

    function testValidatorTimeBoundaries() public {
        OF.TokenInitParams memory p = _valid();
        p.tradeParams = abi.encode(30, 3600, auction);
        validator.validate(Policy.PID, p);
        p.tradeParams = abi.encode(3600, 30, auction);
        validator.validate(Policy.PID, p);
        p.tradeParams = abi.encode(29, 120, auction);
        _reject(p);
        p.tradeParams = abi.encode(3601, 120, auction);
        _reject(p);
        p.tradeParams = abi.encode(60, 29, auction);
        _reject(p);
        p.tradeParams = abi.encode(60, 3601, auction);
        _reject(p);
    }

    function testValidatorExactCurveAndQuote() public {
        OF.TokenInitParams memory p = _valid();
        p.quoteAsset = OTHER;
        _reject(p);
        p = _valid();
        p.saleAmount++;
        _reject(p);
        p = _valid();
        p.maxSupply--;
        _reject(p);
        p = _valid();
        p.raiseAmount++;
        _reject(p);
        p = _valid();
        p.raiseAmount = 0;
        _reject(p);
        p = _valid();
        p.saleAmount = p.maxSupply + 1;
        _reject(p);
    }

    function testValidatorRejectsOtherSlotData() public {
        OF.TokenInitParams memory p = _valid();
        p.tokenParams = hex"01";
        _reject(p);
        p = _valid();
        p.vaultParams = hex"01";
        _reject(p);
        p = _valid();
        p.curveParams = hex"01";
        _reject(p);
        p = _valid();
        p.migrateParams = hex"01";
        _reject(p);
        p = _valid();
        p.customDataParams = hex"01";
        _reject(p);
    }
}
