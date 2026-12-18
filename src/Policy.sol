// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

enum Phase {UNREGISTERED, PREPARING, OPEN, CLEARING, DECRYPTING, PRICED, UNWRAP_REQUESTED, UNWRAPPED, EXECUTING, EXECUTED, ABORTING, REFUNDING}

interface IOpening {
    function phase(address token) external view returns (Phase);
    function book(address token) external view returns (address);
}

library Policy {
    address internal constant WBNB = 0xae13d989daC2f0dEbFf460aC112a837C89BAa7cd;
    uint256 internal constant PID = 9100002;
    uint256 internal constant MAX_SUPPLY = 10_000_000_000 ether;
    uint256 internal constant SALE = 8_000_000_000 ether;
    uint256 internal constant RAISE = 0.1 ether;
    uint256 internal constant LOT = 100_000_000 ether;
    uint256 internal constant UNIT = 1e12;
    uint64 internal constant CAP = uint64(SALE / LOT - 1);
    uint64 internal constant TIMEOUT = 600;
    struct Params {uint32 preparation; uint32 window; address auction;}
    error InvalidParams();

    function params(bytes memory data) internal view returns (Params memory p) {
        if(data.length != 96) revert InvalidParams();
        p = abi.decode(data, (Params));
        if(p.preparation < 30 || p.preparation > 3600 || p.window < 30 || p.window > 3600 || p.auction.code.length == 0) revert InvalidParams();
    }
}
