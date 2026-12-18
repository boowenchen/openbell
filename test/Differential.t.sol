// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {Base, Result, State} from "callbook/test/Base.t.sol";
import {MockCurve} from "callbook/test/mocks/Adapters.sol";
import {LaunchBook} from "callbook/src/LaunchBook.sol";
import {Receipt as OrderReceipt} from "callbook/src/Orders.sol";

/// The mock venue charges 1 + 2 + ... + T. Funding, settlement, unwrapping,
/// two-step delivery and balances all use the real encrypted engine and OZ wrappers.
contract DifferentialTest is Base {
    struct Bid {
        uint64 quantity;
        uint8 limit;
        uint64 balance;
        uint64 fill;
        uint64 payment;
    }

    MockCurve private curve;
    Bid[] private bids;
    uint64[] private grid;

    function _open(uint8 levels, uint64 first, uint64 tick) private {
        _tokens();
        uint64[] memory supply = new uint64[](levels);
        for (uint8 k; k < levels; ++k) {
            grid.push(first + k * tick);
            supply[k] = 2 * grid[k] - 1;
        }
        curve = new MockCurve();
        eng = curve;
        curve.initialize{value: 5e15}(LaunchBook.Launch(address(cQ), address(cB), grid, 60, 600), supply);
    }

    function _bid(uint64 rawQ, uint8 rawLimit, uint64 balance) private {
        address buyer = _user(bids.length);
        _fund(buyer, balance, 0);
        uint256 id = _buy(buyer, rawQ, rawLimit);
        uint8 limit = rawLimit < grid.length ? rawLimit : uint8(grid.length - 1);
        uint64 quantity = rawQ > 1 << 30 ? 1 << 30 : rawQ;
        if (quantity * grid[limit] > balance) quantity = 0;
        assertEq(_bal(cQ, buyer), balance - quantity * grid[limit], "actual escrow");
        assertEq(id, bids.length);
        bids.push(Bid(quantity, limit, balance, 0, 0));
    }

    /// Reference search exhausts all prices and all feasible volumes, breaking ties
    /// at the first maximum (the mock supply curve is strictly increasing).
    function _model() private view returns (Result memory best) {
        for (uint8 k; k < grid.length; ++k) {
            uint64 better;
            uint64 eligible;
            for (uint256 i; i < bids.length; ++i) {
                if (bids[i].limit > k) better += bids[i].quantity;
                if (bids[i].limit >= k) eligible += bids[i].quantity;
            }
            uint64 capacity;
            while (_cost(capacity + 1) <= (capacity + 1) * grid[k]) ++capacity;
            uint64 traded = eligible < capacity ? eligible : capacity;
            if (traded <= best.volume) continue;
            bool rationBids = eligible >= capacity;
            uint64 prior = k == 0 ? 0 : 2 * grid[k - 1] - 1;
            best = Result(true, k, traded, rationBids, rationBids ? better : prior, rationBids ? eligible : capacity);
        }
    }

    function _cost(uint64 t) private pure returns (uint64) {
        return t * (t + 1) / 2;
    }

    /// Stream remainders forward in submission order. No encrypted snapshots,
    /// filled endpoints, or differences of rounded prefix payments in this oracle.
    function _allocate(Result memory best) private {
        uint64 quota = best.volume - best.priority;
        uint64 size = best.level - best.priority;
        uint64 lotCarry;
        uint64 quoteCarry = best.volume - 1;
        uint64 cost = _cost(best.volume);
        uint64 totalFill;
        uint64 totalPaid;
        for (uint256 i; i < bids.length; ++i) {
            Bid storage b = bids[i];
            if (b.limit < best.k) continue;
            if (best.buyersRationed && b.limit == best.k && size != 0) {
                lotCarry += quota * b.quantity;
                b.fill = lotCarry / size;
                lotCarry %= size;
            } else {
                b.fill = b.quantity;
            }
            quoteCarry += b.fill * cost;
            b.payment = quoteCarry / best.volume;
            quoteCarry %= best.volume;
            assertLe(b.fill, b.quantity);
            assertLe(b.payment, b.fill * grid[b.limit]);
            assertApproxEqAbs(b.payment * best.volume, b.fill * cost, best.volume - 1);
            totalFill += b.fill;
            totalPaid += b.payment;
        }
        assertEq(lotCarry, 0);
        assertEq(quoteCarry, best.volume - 1);
        assertEq(totalFill, best.volume);
        assertEq(totalPaid, cost);
    }

    function _compare(uint256 offset) private {
        Result memory expected = _model();
        _allocate(expected);
        _clear(1);
        assertEq(abi.encode(eng.result(1)), abi.encode(expected), "published result");
        curve.requestUnwrap();
        bytes32[] memory hs = new bytes32[](1);
        hs[0] = curve.requestId();
        (, bytes memory proof) = decryptPublicWithSignatures(hs);
        curve.finalizeUnwrap(proof);
        curve.execute();
        assertEq(uint8(_state(1)), uint8(State.SETTLED));
        assertEq(uQ.balanceOf(address(0xCAFE)), _cost(expected.volume));
        for (uint256 j; j < bids.length; ++j) {
            uint256 i = (bids.length - 1 - j + offset) % bids.length;
            Bid storage b = bids[i];
            curve.prepareClaim(i);
            curve.claim(_ids(i, 1));
            OrderReceipt memory r = eng.receipt(i);
            assertEq(plaintextOf(r.fill), b.fill, "tier allocation");
            assertEq(plaintextOf(r.payment), b.payment, "telescoping payment");
            assertEq(plaintextOf(r.refund), b.quantity * grid[b.limit] - b.payment, "refund");
            assertEq(_bal(cQ, _user(i)), b.balance - b.payment, "quote balance");
            assertEq(_bal(cB, _user(i)), b.fill, "base balance");
        }
        assertEq(_bal(cB, address(eng)), 0);
        assertEq(_bal(cQ, address(eng)), 0);
    }

    function test_paymentRounding() public {
        _open(4, 2, 2);
        _bid(1, 1, 100);
        _bid(2, 2, 100);
        _bid(3, 3, 100);
        _compare(0);
        assertEq(bids[0].payment, 4); // 21 / 6 rounds up for the first lot
        assertEq(bids[2].payment, 10);
    }

    function test_wrongTier() public {
        _open(4, 2, 2);
        _bid(4, 1, 100);
        _bid(1, 3, 100);
        _bid(5, 1, 100);
        _bid(3, 0, 100);
        _bid(1, 2, 100);
        _compare(0);
        assertEq(bids[0].fill, 2);
        assertEq(bids[2].fill, 3);
        assertEq(bids[3].fill, 0);
    }

    /// forge-config: default.fuzz.runs = 200
    function testFuzz_curveModel(uint256 seed) public {
        uint8 levels = 1 + uint8(seed % 8);
        _open(levels, 1 + uint64((seed >> 8) % 7), 1 + uint64((seed >> 16) % 4));
        for (uint256 i; i < 5; ++i) {
            uint256 x = uint256(keccak256(abi.encode(seed, i)));
            uint64 q = i < 3 ? 1 + uint64(x % 12) : uint64(x % 16);
            uint8 limit = uint8((x >> 8) % (levels + 1));
            if (i == 4 && x >> 252 == 0) q = type(uint64).max;
            uint64 balance = i >= 3 && x & 4 != 0 ? 1 : 1e12;
            _bid(q, limit, balance);
        }
        _compare(seed % bids.length);
    }
}
