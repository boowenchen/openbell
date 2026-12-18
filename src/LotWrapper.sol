// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {ERC7984} from "@openzeppelin/confidential-contracts/token/ERC7984/ERC7984.sol";
import {ERC7984ERC20Wrapper} from "@openzeppelin/confidential-contracts/token/ERC7984/extensions/ERC7984ERC20Wrapper.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {euint64} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaMultiChainConfig} from "@fhevm/solidity/config/ZamaConfig.sol";
import {Policy} from "./Policy.sol";

error PublicDisclosureDisabled();

contract LotWrapper is ERC7984ERC20Wrapper, ZamaMultiChainConfig {
    constructor(address asset) ERC7984("Sealed opening lots","LOT","") ERC7984ERC20Wrapper(IERC20(asset)) {}
    function rate() public pure override returns(uint256){return Policy.LOT;}
    function decimals() public pure override returns(uint8){return 0;}
    function requestDiscloseEncryptedAmount(euint64) public pure override {revert PublicDisclosureDisabled();}
}

contract ConfidentialWBNB is ERC7984ERC20Wrapper, ZamaMultiChainConfig {
    constructor() ERC7984("Confidential WBNB","cWBNB","") ERC7984ERC20Wrapper(IERC20(Policy.WBNB)) {
        require(rate()==Policy.UNIT);
    }
    function requestDiscloseEncryptedAmount(euint64) public pure override {revert PublicDisclosureDisabled();}
}
