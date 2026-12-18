// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {IOpenFourPresetValidator} from "oft/interfaces/IOpenFourPresetValidator.sol";
import {OpenFourTypes} from "oft/libraries/OpenFourTypes.sol";
import {Policy} from "./Policy.sol";

/// @notice Only the measured bondingV1 configuration is admitted.
contract SealedOpenPresetValidator is IOpenFourPresetValidator {
    error UnsupportedPreset();

    address public immutable expectedAuction;

    constructor(address auction) {
        if (auction.code.length == 0) revert UnsupportedPreset();
        expectedAuction = auction;
    }

    function validate(uint256 presetId, OpenFourTypes.TokenInitParams calldata p) external view override {
        if (
            presetId != Policy.PID || p.quoteAsset != Policy.WBNB || p.maxSupply != Policy.MAX_SUPPLY
                || p.saleAmount != Policy.SALE || p.raiseAmount != Policy.RAISE || p.tokenParams.length != 0
                || p.vaultParams.length != 0 || p.curveParams.length != 0 || p.migrateParams.length != 0
                || p.customDataParams.length != 0 || Policy.params(p.tradeParams).auction != expectedAuction
        ) revert UnsupportedPreset();
    }
}
