# OpenFour Fork-Measured Facts (BSC Testnet, Chain 97)

All measurements below were collected against our own `fork-deploy` instance of OpenFour Core on a local Anvil fork of BSC testnet (chain ID 97), using the pinned `bondingV1` preset (`id = 1778027615722`) and our registered `SealedOpen` preset (`id = 9100002`). No real-network transactions were sent.

## 1. Policy & Unit Table

| Quantity | Value | Notes |
| --- | --- | --- |
| Chain | BSC Testnet (chain ID 97) | Forked at block `149172326` (probe) and `149191500` (full fork suite) |
| Quote underlying (`WBNB`) | `0xae13d989daC2f0dEbFf460aC112a837C89BAa7cd` | 18 decimals |
| Confidential quote (`cWBNB`) | `ConfidentialWBNB` (`ERC7984ERC20Wrapper`) | 6 decimals, `rate = 1e12` wei per quote unit (`Policy.UNIT`) |
| Base token (`OpenFourToken`) | 18 decimals | `MAX_SUPPLY = 10,000,000,000e18`, `SALE = 8,000,000,000e18`, `RAISE = 0.1e18` |
| Lot size (`Policy.LOT`) | `100,000,000e18` (`1e26` token wei) | 80 lots span the full `SALE` inventory |
| Confidential base (`LotWrapper`) | `ERC7984ERC20Wrapper`, `decimals = 0`, `rate = 1e26` | 1 raw confidential unit = 1 exact lot |
| Safety cap (`Policy.CAP`) | `79` lots (`SALE / LOT - 1`) | Leaves at least 1 full lot unsold so opening settlement cannot trigger `SoldOut` / PCS V2 migration |
| Price grid (`K = 32`) | `p_0 = 318` to `p_31 = 6,177` quote units/lot | `p_0 = floor(getInitialPrice() * LOT / 1e18 / UNIT) = 318`, `p_k = ceil(1.1 * p_{k-1})`, ~19.4x price discovery range |
| Dust handling | `dust = charged * UNIT - gross` (`0 <= dust < 1e12` wei) | Returned in WBNB to `sponsor` during `_execute`; `charged = ceil(gross / UNIT)` |

## 2. Reused Official Modules Verified on Fork

Captured from `ITagDescriptor.descriptor()` on a newly created `bondingV1` token in `test/Probe.fork.sol`:

- Token: `token.standard`
- Token module (slot 0): `module.token.standard`
- Vault module (slot 1): `module.vault.standard`
- Curve module (slot 2): `module.curve.bonding`
- Migrate module (slot 4): `module.migrate.pcs_v2`
- Custom data (slot 5): empty (`bytes32(0)`)
- Initial curve price: `BondingCurveModule.getInitialPrice() = 3,188,775` (wei per `1e18` token)
- FeeRouter preview on `bondingV1`: 1.00% total (`50 bps` protocol + `50 bps` dev pool), computed via `feeRouter.previewDistribution(presetId, curveQuote, [], false, createBlock)`.

## 3. Exact-Amount Buy Verification (`core.buy`)

Measured in `test/Probe.fork.sol:test_exactOutputAndAverage` using snapshot-isolated `core.buy(token, T * Policy.LOT, cost, 0, "")` with WBNB ERC-20 allowance (`msg.value = 0`). In every case:

- `CurveResult.adjustedAmount == 0` (no partial clamping)
- `TradeExecuted.executedAmount == TradeExecuted.requestedAmount == T * 1e26`
- `IERC20(token).balanceOf(buyer)` delta equals `T * 1e26` exactly
- `Vault.remainingForSale()` drops by `T * 1e26` exactly
- Actual WBNB debited equals `OpenFour.cost(...)` to the exact wei (`0` wei discrepancy)

| `T` (lots) | Requested (`token wei`) | Executed (`token wei`) | Token Balance Delta | Curve Net Quote (`wei`) | Fees (`wei`) | Full Cost `C(T)` (`wei`) | `ceil(C(T)/1e12)` (cWBNB units) | Avg Cost `C(T)/T` (`wei/lot`) |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | `100,000,000e18` | `100,000,000e18` | `100,000,000e18` | `321,874,597,656,752` | `3,218,745,976,566` | `325,093,343,633,318` | `326` | `325,093,343,633,318` |
| 5 | `500,000,000e18` | `500,000,000e18` | `500,000,000e18` | `1,672,240,802,675,585` | `16,722,408,026,754` | `1,688,963,210,702,339` | `1,689` | `337,792,642,140,467` |
| 20 | `2,000,000,000e18` | `2,000,000,000e18` | `2,000,000,000e18` | `7,836,990,595,611,285` | `78,369,905,956,112` | `7,915,360,501,567,397` | `7,916` | `395,768,025,078,369` |
| 40 | `4,000,000,000e18` | `4,000,000,000e18` | `4,000,000,000e18` | `20,325,203,252,032,520` | `203,252,032,520,324` | `20,528,455,284,552,844` | `20,529` | `513,211,382,113,821` |
| 79 (`CAP`) | `7,900,000,000e18` | `7,900,000,000e18` | `7,900,000,000e18` | `95,272,551,857,211,769` | `952,725,518,572,116` | `96,225,277,375,783,885` | `96,226` | `1,218,041,485,769,416` |

## 4. Monotonicity of `C(t) / t` and `ceil(C(t) / UNIT) / t`

`test/Probe.fork.sol` exhaustively checked every integer `t` from `1` through `79` (`Policy.CAP`) on the live `BondingCurveModule` + `FeeRouter`:

1. Exact wei average cost non-decreasing: `C(t) * (t - 1) >= C(t - 1) * t` held for all `t in [1, 79]`.
2. Ceiling-rounded quote-unit average cost non-decreasing: `units(t) * (t - 1) >= units(t - 1) * t` held for all `t in [1, 79]`, where `units(t) = ceil(C(t) / 1e12)`.

Full `t = 1..79` curve cost table (wei and cWBNB units):

| `t` | `C(t)` (wei) | `units(t)` | `t` | `C(t)` (wei) | `units(t)` | `t` | `C(t)` (wei) | `units(t)` | `t` | `C(t)` (wei) | `units(t)` |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | `325,093,343,633,318` | 326 | 21 | `8,407,325,194,228,634` | 8,408 | 41 | `21,358,572,312,770,785` | 21,359 | 61 | `45,475,346,914,673,750` | 45,476 |
| 2 | `656,355,601,767,610` | 657 | 22 | `8,910,811,677,895,411` | 8,911 | 42 | `22,214,076,246,334,309` | 22,215 | 62 | `47,238,986,119,493,058` | 47,239 |
| 3 | `993,964,046,713,028` | 994 | 23 | `9,426,229,508,196,720` | 9,427 | 43 | `23,096,149,755,371,197` | 23,097 | 63 | `49,082,073,434,125,268` | 49,083 |
| 4 | `1,338,102,808,691,042` | 1,339 | 24 | `9,954,007,884,362,679` | 9,955 | 44 | `24,006,050,129,645,634` | 24,007 | 64 | `51,010,101,010,101,008` | 51,011 |
| 5 | `1,688,963,210,702,339` | 1,689 | 25 | `10,494,596,841,230,256` | 10,495 | 45 | `24,945,115,257,958,285` | 24,946 | 65 | `53,029,079,159,935,378` | 53,030 |
| 6 | `2,046,744,123,209,942` | 2,047 | 26 | `11,048,468,529,114,774` | 11,049 | 46 | `25,914,770,191,878,624` | 25,915 | 66 | `55,145,598,941,098,609` | 55,146 |
| 7 | `2,411,652,340,019,100` | 2,412 | 27 | `11,616,118,589,197,477` | 11,617 | 47 | `26,916,534,361,533,226` | 26,917 | 67 | `57,366,904,035,266,189` | 57,367 |
| 8 | `2,783,902,976,846,745` | 2,784 | 28 | `12,198,067,632,850,240` | 12,199 | 48 | `27,952,029,520,295,201` | 27,953 | 68 | `59,700,973,574,408,900` | 59,701 |
| 9 | `3,163,719,894,194,624` | 3,164 | 29 | `12,794,862,834,177,877` | 12,795 | 49 | `29,022,988,505,747,125` | 29,023 | 69 | `62,156,617,909,382,802` | 62,157 |
| 10 | `3,551,336,146,272,853` | 3,552 | 30 | `13,407,079,646,017,698` | 13,408 | 50 | `30,131,264,916,467,778` | 30,132 | 70 | `64,743,589,743,589,741` | 64,744 |
| 11 | `3,946,994,457,865,565` | 3,947 | 31 | `14,035,323,650,708,265` | 14,036 | 51 | `31,278,843,818,314,305` | 31,279 | 71 | `67,472,713,586,751,974` | 67,473 |
| 12 | `4,350,947,731,188,970` | 4,351 | 32 | `14,680,232,558,139,534` | 14,681 | 52 | `32,467,853,610,286,843` | 32,468 | 72 | `70,356,037,151,702,785` | 70,357 |
| 13 | `4,763,459,584,965,896` | 4,764 | 33 | `15,342,478,364,941,999` | 15,343 | 53 | `33,700,579,199,194,156` | 33,701 | 73 | `73,407,009,159,697,330` | 73,408 |
| 14 | `5,184,804,928,131,415` | 5,185 | 34 | `16,022,769,690,182,903` | 16,023 | 54 | `34,979,476,654,694,714` | 34,980 | 74 | `76,640,689,089,417,553` | 76,641 |
| 15 | `5,615,270,570,793,179` | 5,616 | 35 | `16,721,854,304,635,760` | 16,722 | 55 | `36,307,189,542,483,659` | 36,308 | 75 | `80,073,995,771,670,188` | 80,074 |
| 16 | `6,055,155,875,299,759` | 6,056 | 36 | `17,440,521,872,601,687` | 17,441 | 56 | `37,686,567,164,179,103` | 37,687 | 76 | `83,726,003,490,401,394` | 83,727 |
| 17 | `6,504,773,450,522,805` | 6,505 | 37 | `18,179,606,927,417,784` | 18,180 | 57 | `39,120,684,968,741,504` | 39,121 | 77 | `87,618,296,529,968,451` | 87,619 |
| 18 | `6,964,449,892,736,744` | 6,965 | 38 | `18,939,992,104,224,237` | 18,940 | 58 | `40,612,867,443,150,303` | 40,613 | 78 | `91,775,396,085,740,911` | 91,776 |
| 19 | `7,434,526,576,785,990` | 7,435 | 39 | `19,722,611,656,318,845` | 19,723 | 59 | `42,166,713,840,928,387` | 42,167 | 79 | `96,225,277,375,783,885` | 96,226 |
| 20 | `7,915,360,501,567,397` | 7,916 | 40 | `20,528,455,284,552,844` | 20,529 | 60 | `43,786,127,167,630,055` | 43,787 | | | |

## 5. On-Chain Verified 32-Level Supply Table (`N_0 .. N_31`)

Measured in `test/Fork.fork.sol:test_forkLogSupplyTableAndRegisterGas` on the live fork-deployed OpenFour Core:

| `k` | `p_k` (cWBNB/lot) | `N_k` (lots) | `k` | `p_k` (cWBNB/lot) | `N_k` (lots) | `k` | `p_k` (cWBNB/lot) | `N_k` (lots) | `k` | `p_k` (cWBNB/lot) | `N_k` (lots) |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 0 | 318 | 0 | 8 | 686 | 56 | 16 | 1,476 | 79 | 24 | 3,168 | 79 |
| 1 | 350 | 8 | 9 | 755 | 61 | 17 | 1,624 | 79 | 25 | 3,485 | 79 |
| 2 | 385 | 17 | 10 | 831 | 65 | 18 | 1,787 | 79 | 26 | 3,834 | 79 |
| 3 | 424 | 25 | 11 | 915 | 69 | 19 | 1,966 | 79 | 27 | 4,218 | 79 |
| 4 | 467 | 33 | 12 | 1,007 | 73 | 20 | 2,163 | 79 | 28 | 4,640 | 79 |
| 5 | 514 | 40 | 13 | 1,108 | 76 | 21 | 2,380 | 79 | 29 | 5,104 | 79 |
| 6 | 566 | 46 | 14 | 1,219 | 79 | 22 | 2,618 | 79 | 30 | 5,615 | 79 |
| 7 | 623 | 51 | 15 | 1,341 | 79 | 23 | 2,880 | 79 | 31 | 6,177 | 79 |

## 6. Fork Gas Measurements

- Atomic `OpeningLauncher.launch` (`core.createToken` + `OpeningAuction.register` including clone, `LotWrapper` deployment, and 32-level on-chain `N_k` verification): **8,891,778 gas** (first token) / **8,903,683 gas** (subsequent token).
- `Deploy.s.sol` dry-run on chain-97 fork (`ConfidentialWBNB` + `OpeningAuction` + `OpeningLauncher` + `OpeningBook` impl + `SealedOpenTradeModule` + `SealedOpenPresetValidator` + `upsertModule` + `upsertPreset`): **23,741,649 gas** (~0.002374 tBNB at 0.1 gwei).
