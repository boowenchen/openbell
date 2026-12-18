# OpenBell

Encrypted opening call auction for OpenFour (`four.meme`) bonding-curve launches on BNB Smart Chain (BNB Chain Privacy Hackathon — Four.meme Track).

- **Live Web Console**: [https://openbell.sidecoo.com](https://openbell.sidecoo.com)
- **Demo Video**: [https://youtu.be/90RRI1HwBp8](https://youtu.be/90RRI1HwBp8) (1:27)
- **Repository**: [https://github.com/boowenchen/openbell](https://github.com/boowenchen/openbell)
- **Threat Model & Selective Visibility**: [`THREAT-MODEL.md`](THREAT-MODEL.md) · [`visibility.json`](visibility.json)
- **Verification Evidence**: [`evidence.json`](evidence.json) · [`docs/REDTEAM-REPORT.md`](docs/REDTEAM-REPORT.md) · [`docs/OPENFOUR-FACTS.md`](docs/OPENFOUR-FACTS.md) · [`docs/SUBMIT-PACK.md`](docs/SUBMIT-PACK.md) · [`docs/BSC-SNIPER-DATA.md`](docs/BSC-SNIPER-DATA.md)

## Target Users & Problem Solved

OpenBell targets **token creators** and **early retail buyers** launching on OpenFour (`four.meme`) bonding curves who want an equal opening price without creator block-0 self-buy asymmetry or early-block sniper front-running.

Across a 72-hour BSC Mainnet measurement of **9,367** new four.meme tokens ([`docs/BSC-SNIPER-DATA.md`](docs/BSC-SNIPER-DATA.md)):

- **65.6%** of creators bought inside their own creation transaction at the lowest curve price before any external wallet could act.
- **2.4% / 3.6% / 5.0%** of tokens received external non-creator buys within block 0 / 3 / 20 (`+25.5 BNB` realized block-0 profit vs `483 BNB` late-buyer inflow).
- **P99 = 30** external wallets in the first 3 blocks (max `30` in a single block, max `152` orders in 20 blocks)—well below OpenBell's `1,024`-order batch ceiling.

OpenBell replaces the first-come-first-served opening race with a timed, FHE-encrypted call auction: direct curve trades stay closed until the opening batch clears, `OpeningBook` buys the exact clearing volume `T <= 79` lots in a single OpenFour Core call, and every winning participant (including the creator, if participating) shares the exact same batch average cost `C(T) / T`.

## Chains, Contracts & Deployment Status

- **Target network**: BNB Smart Chain Testnet (`chainId = 97`, using testnet WBNB `0xae13d989daC2f0dEbFf460aC112a837C89BAa7cd` and Zama fhEVM).
- **Live BSC Testnet deployment (developer-owned OpenFour fork)**: Both our developer-owned OpenFour Core & Registry proxies (`script/core.cjs --testnet`, blocks `149224332`–`149224538`) and the complete OpenBell contract suite (`script/Deploy.s.sol:Deploy`, blocks `149224635`–`149224685`, `17,983,000` actual gas across 8 txs at `0.1` gwei) are deployed live on **BSC Testnet (Chain 97)** and **8/8 verified on Sourcify**.
- **Explicit scope disclosure**: The live Chain-97 Registry and Core proxies are **developer-owned** (`0xC6135E0A4ccf4b2eD558ea201f59a61885B84B49`). No mainnet deployment has been made, and listing `module.trade.sealed_open` and preset `9100002` on the official Four.meme Registry requires independent security audit and Four.meme team review (including Partner Form confirmation that a Trade module's `evaluate()` may `staticcall` an external `OpeningAuction.phase(token)` view).

### Live BSC Testnet (Chain 97) Deployed Contracts

| Contract | Live Address (Chain 97) | Deploy / Registration Tx | Sourcify Status |
| --- | --- | --- | --- |
| Developer Fork `OpenFourRegistry` | `0x0AF7EF917FbD4af0359606Ee524befd1Ea947ed4` | [`0x4b291ca6…fd387a`](https://testnet.bscscan.com/tx/0x4b291ca6407191aa92d2350470c9bc9aed4d4ce7a35f90133156cbc090fd387a) | Upstream ERC-1967 proxy |
| Developer Fork `OpenFourCore` | `0xAA5591d2481aDf733C869231F524E8ad38cAC1FB` | [`0x79f5041d…ddc916`](https://testnet.bscscan.com/tx/0x79f5041d546e955c0471058aba43642ca8c3aa0c66ed69ae6719fb7bc0ddc916) | Upstream ERC-1967 proxy |
| `ConfidentialWBNB` (`cWBNB`) | `0xfcB961e295F47D072f8CC7BD17236Eb7d3a3459E` | [`0x0f443d7e…4adfe1`](https://testnet.bscscan.com/tx/0x0f443d7ed3a0bc67fc199ba80f211e10e56f54dfe824d5254d2a3de5f64adfe1) | `exact_match` |
| `OpeningAuction` | `0x9CcEB94Eff5859B29878A7074E94c8026778f376` | [`0x19ea4f5f…5d985b`](https://testnet.bscscan.com/tx/0x19ea4f5f7dcca7daf8e656b8ce83b80c5787b71e8759455c45ce1db0a5d985be) | `match` |
| `OpeningLauncher` | `0x1db3669C774b7Da8908fda6fD49BFA1c284C37C8` | Deployed in `OpeningAuction` ctor (`0x19ea4f5f…`) | `match` |
| `OpeningBook` (impl) | `0x393F604E4901CA7Afba849d225Ac0b2E409e1c90` | Deployed in `OpeningAuction` ctor (`0x19ea4f5f…`) | `match` |
| `SealedOpenTradeModule` | `0xe2A1dC6AC46c9644e0941111650199D4F523BaB9` | [`0x5c5aa5b3…7aa937`](https://testnet.bscscan.com/tx/0x5c5aa5b3964006826e88ebdf42a9165395ebc09df88cc257caa59667a67aa937) | `match` |
| `SealedOpenPresetValidator` | `0x3639238BE14f8293B2e53eb3F9B9eFF47b681e2f` | [`0x6f2c0cd9…726a55`](https://testnet.bscscan.com/tx/0x6f2c0cd953dd0ab9608a27ba7ce304ab0ee66dc5594ec9d0781fb98b10726a55) | `exact_match` |
| `Orders` (`callbook` library) | `0x169ABdF71d897cd634809A04f6d8F797E59DD0fF` | [`0xcf3f80fd…ae18c5`](https://testnet.bscscan.com/tx/0xcf3f80fd4a6afb2dffc94b9685d184ff702bbd6000718d6f1bd12ac962ae18c5) | `match` |
| `Clearing` (`callbook` library) | `0x708AD61C2d1f64d1F1ECFb99d5610eEEF409Eac1` | [`0xe4553e21…33956b`](https://testnet.bscscan.com/tx/0xe4553e21906f297925cfc30907bdae58f46b4168e4108b17d9fcb540bc33956b) | `exact_match` |
| `upsertModule(module.trade.sealed_open)` | Beacon `0xA946A0055a8E387c14E8707c3E3905c28774A9fE` | [`0x8edec0cf…b11856`](https://testnet.bscscan.com/tx/0x8edec0cfc451b8aa559a6bdeecb60d50e55f49314448ab2f23ba35e534b11856) | Registered on fork Registry |
| `upsertPreset(9100002)` (`SealedOpen`) | Preset `9100002` (`active = true`, `createEnabled = true`) | [`0x16de3ea6…e11ee0`](https://testnet.bscscan.com/tx/0x16de3ea62907c3a323825b9d51761e5afa11a469829f78873eafc7afa1e11ee0) | Registered on fork Registry |

### Architecture & OpenFour 6-Slot Composition

| Contract / Slot | Role |
| --- | --- |
| Official `bondingV1` slots (`token`, `vault`, `curve`, `migrate`) | Reused unmodified: `OpenFourToken`, `StandardTokenModule` (slot 0), `StandardVault` (slot 1), `BondingCurveModule` (slot 2), `BondingPcsV2MigrateModule` (slot 4), empty custom data (slot 5). |
| [`src/SealedOpenTradeModule.sol`](src/SealedOpenTradeModule.sol) | **New Trade slot (slot 3, `module.trade.sealed_open`)**. Strictly view-only and fail-closed. Blocks direct buys/sells across all pre-settlement phases, permits only `auction.book(token)` to buy during `EXECUTING`, and opens normal two-way trading on `EXECUTED` or `REFUNDING` (via the auction's single strict deadline comparison `block.timestamp > closeAt + deadline`). |
| [`src/SealedOpenPresetValidator.sol`](src/SealedOpenPresetValidator.sol) | **New Preset Validator (preset `9100002`)**. Admits only measured `bondingV1` parameters (`MAX_SUPPLY = 10B`, `SALE = 8B`, `RAISE = 0.1 WBNB`, zero presale, anti-sniper disabled, empty custom data, pinned `expectedAuction`). |
| [`src/OpeningLauncher.sol`](src/OpeningLauncher.sol) | Atomic `createToken + register` in one transaction, propagating `payer` so unused launch bond and `< 1e12` wei WBNB dust return to the launch caller, with scoped `receive()` forwarding any excess native Core `createFee` refund back to `msg.sender`. |
| [`src/OpeningAuction.sol`](src/OpeningAuction.sol) | Single public, admin-free registry isolating every token into its own EIP-1167 `OpeningBook` clone (batch `1`) and dedicated `LotWrapper`. |
| [`src/OpeningBook.sol`](src/OpeningBook.sol) | Concrete `CurveBook` / `LaunchBook` adapter. Builds the 32-level price grid (`p_0 = 318` to `p_31 = 6,177` cWBNB/lot, `+10%`/tier), verifies `N_0..N_31` on-chain against `OpenFour.cost()`, unwraps `T * p_{k*}` cWBNB, buys exact `T` lots (`T <= 79` CAP), wraps into `LotWrapper`, rewraps leftover WBNB, and handles abort/rewrap recovery. |
| [`src/LotWrapper.sol`](src/LotWrapper.sol) | `LotWrapper` (`ERC7984ERC20Wrapper`, `decimals = 0`, `rate = 1e26 = Policy.LOT`) + `ConfidentialWBNB` (`cWBNB`, `decimals = 6`, `rate = 1e12`). |
| [`src/OpenFour.sol`](src/OpenFour.sol) & [`src/Policy.sol`](src/Policy.sol) | Shared policy constants, 96-byte flat parameter validation, `core.tokens(token)` tuple decoding, and exact-output fee-inclusive `OpenFour.cost()`. |

## Shared `callbook` Engine Disclosure

`openbell` builds directly on our shared **`callbook`** encrypted call-auction engine (`CurveBook` / `LaunchBook` / `Clearing` / `Orders`, running in `Mode.Curve`) linked via [`remappings.txt`](remappings.txt) at pinned commit `7297a09bd1116adab746881455fa665a03f0a2b8` (no source copy-pasting). The shared engine provides the 32-tier encrypted clearing state machine, ERC-7984 escrow/delivery accounting, telescoping ceiling payment math (`ceil(C * X_i / T) - ceil(C * X_{i-1} / T)`), and bounded HCU step schedules; `openbell` contributes the OpenFour Trade module, Preset Validator, atomic Launcher, exact-output bonding-curve `OpeningBook` adapter, on-chain supply-table verification, `LotWrapper`, chain-97 OpenFour fork verification suite, and static Web Console.

## Simulated / Self-Operated Components Disclosure

- **Web Console (`apps/web/`)**: Static, client-side Opening Bell Console deployed to [https://openbell.sidecoo.com](https://openbell.sidecoo.com). Its interactive simulator executes a deterministic TypeScript mirror of `Clearing.sol`, `Orders.sol`, `OpeningBook.sol`, and `SealedOpenTradeModule.sol` over the exact 79-point chain-97 fork-measured `C(t)` curve and 32-tier `N_k` supply table from [`docs/OPENFOUR-FACTS.md`](docs/OPENFOUR-FACTS.md); it does not submit live transactions or claim mainnet deployment.
- **OpenFour Core & Registry in Fork Tests**: Deployed by our own throwaway key via `script/core.cjs` on local Anvil forks of BSC Testnet (chain 97) using the official testnet OpenFour implementation bytecode.
- **Demo Video Narration**: The published demo video ([https://youtu.be/90RRI1HwBp8](https://youtu.be/90RRI1HwBp8)) uses synthesized English narration.

## Confidentiality vs. Public & Three-Tier Verification

Full 9-fact × 8-actor visibility matrix in [`THREAT-MODEL.md`](THREAT-MODEL.md) and [`visibility.json`](visibility.json):

- **Private (`HIDDEN (FHE)` under Zama fhEVM)**: Individual order quantity `q`, limit price index `L`, escrowed `cWBNB` amount `t`, non-clearing demand totals `DL_k`, funded order counter, per-order prefix snapshots, and individual fill / payment / refund / debt handles (readable only by the order owner and up to 3 explicit viewers via `disclose(orderId, viewer)`).
- **Public (`VISIBLE`)**: Wallet addresses, submission timestamps, order count, `0.0001 BNB` keeper fees, `0.005 BNB` launch bond, `cWBNB` wrap/unwrap amounts (pre-wrap during `PREPARING` so window wraps do not reveal budget ceilings), the on-chain verified supply table `N_0..N_31`, the 6-field batch tuple `(ok, k*, T, buyersRationed, A_p, A_lvl)` (masked to `0` except `ok = false` on failure), and the single curve purchase `(T, gross, charged, dustWei)`.
- **Network Metadata (`NOT VISIBLE` to on-chain actors)**: Client IP and RPC/relayer request metadata are visible only to RPC providers and Zama relayers (not FHE-encrypted).

### How Anyone Can Verify a Batch

1. **Publicly verifiable**: Verify the KMS signature checked by `settle()` over `handles(1)`; inspect `TradeExecuted` on OpenFour Core and `Bought(lots, weiPaid, quoteCharged, dustWei)` on `OpeningBook` to confirm `executedAmount == T * LOT`, `weiPaid == OpenFour.cost(T)`, and `quoteCharged == ceil(weiPaid / 1e12)`; verify `N_0..N_31` against `OpenFour.cost()`.
2. **Participant verifiable**: Decrypt your own `(q, L, escrow, fill, payment, refund)` handles (or authorize an auditor via `disclose(orderId, viewer)`) and verify `fill <= q`, `payment <= fill * p_L`, `|payment * T - fill * charged| < T`, and `refund == escrow - payment`.
3. **Protocol assumption**: Confirming `k*` maximizes clearing volume over undisclosed encrypted orders relies on Zama fhEVM coprocessor and threshold KMS execution.

## Reproduction Steps

### 1. Smart Contracts (Foundry + Node)

```bash
# 1. Local unit, OpenFour checklist, lifecycle, HCU, red-team regressions, and 200-run differential fuzz tests (42 tests)
forge test --no-match-path "test/*.fork.sol"

# 2. Targeted mutation suite (5/5 mutants killed, SHA-256 restore verified)
node script/mutate.cjs
```

### 2. Chain-97 OpenFour Fork Suite & Deploy Dry-Run (21 fork tests + dry-run)

```bash
# Terminal 1: start local caching retry proxy (port 18762) and Anvil chain-97 fork on port 8551
node script/proxy.cjs
anvil --port 8551 --fork-url http://127.0.0.1:18762 --fork-block-number 149191500 --chain-id 97 --gas-limit 30000000 --base-fee 0

# Terminal 2: deploy developer-owned OpenFour Core proxies on the local fork (fresh throwaway key)
FORK_RPC=http://127.0.0.1:8551 node script/core.cjs

# Run exact-amount curve probe (1 test) and full OpenFour fork lifecycle suite (20 tests)
FORK_RPC=http://127.0.0.1:8551 forge test --match-path "test/Probe.fork.sol" -vv
FORK_RPC=http://127.0.0.1:8551 forge test --match-path "test/Fork.fork.sol" -vv

# Dry-run testnet deployment script against the local fork (no broadcast)
DEPLOY_META=.local/fork.json forge script script/Deploy.s.sol:Deploy --fork-url http://127.0.0.1:8551 -vv
```

### 3. Static Web Console (`apps/web/`)

```bash
cd apps/web
npm install
npm run typecheck
npm test
npm run build
```

## HCU & Depth Profile (`K = 32`, Caps: `20M` Tx HCU / `4M` Safe Depth)

| Operation | Tx HCU | Max Handle Depth | Status |
| --- | ---: | ---: | --- |
| `submitBuy` | `12,712,152` | `1,665,000` | Pass |
| `clearStep` phase 0 | `7,593,056` | `592,032` | Pass |
| `clearStep` phase 1 | `14,339,096` | `890,002` | Pass |
| `clearStep` phase 2 | `678,064` | `404,000` | Pass |
| `clearStep` phase 3 (slice 1) | `14,065,032` | `758,000` | Pass |
| `clearStep` phase 3 (slice 2) | `14,713,032` | `920,000` | Pass |
| `clearStep` phase 4 (publish) | `220,064` | `110,000` | Pass |
| `requestUnwrap` | `586,064` | `369,032` | Pass |
| `finalizeUnwrap` (success) | `0` | `0` | Pass |
| `finalizeUnwrap` (abort + rewrap) | `586,064` | `531,032` | Pass |
| `execute` (buy + wrap + rewrap) | `803,192` | `531,032` | Pass |
| `abort` (UNWRAPPED rewrap) | `586,064` | `531,032` | Pass |
| `prepareClaim` (step 1 of 2) | `4,869,160` | `2,407,064`–`2,407,096` | Pass |
| `claim` (step 2 of 2) | `6,266,192` | `2,884,064` | Pass |
| `claimRefund` | `748,064` | `369,000` | Pass |

## Known Limitations, Abuse Risks & Next Milestones

- **Multi-wallet bundling is not eliminated**: Funded clusters can still subscribe across multiple wallets or meet `fundedCount >= 3`, but they pay the exact same uniform average cost `C(T) / T` and cannot front-run on the bonding curve.
- **Remainder & rounding bounds**: Marginal-tier rationing remainders (`< 1` lot) follow submission order; telescoping ceiling payments conserve `sum(pay_i) == charged` with `0` book dust while individual payments differ from `fill * charged / T` by `< 1` `cWBNB` unit (`1e12` wei).
- **Thin-book inference**: If only 1–2 orders sit at `k*`, public `A_lvl - A_p` can reveal individual size by subtraction.
- **Unfunded 1,024-slot stuffing & launcher mempool bounds**: See [`docs/REDTEAM-REPORT.md`](docs/REDTEAM-REPORT.md) and [`THREAT-MODEL.md`](THREAT-MODEL.md) (§5, §7) for full disclosures on `OB-01`–`OB-08`, including per-block HCU/window sizing against unfunded slot stuffing (`OB-02`) and submitting `OpeningLauncher.launch()` via private RPC (`OB-03`).
- **Pending-unwrap liveness dependency**: While `UNWRAP_REQUESTED`, recovering burned `cWBNB` requires Zama KMS public decryption proof to run `finalizeUnwrap`; normal curve trading still resumes after strict expiry `closeAt + 600s`.
- **Official OpenFour Registry approval**: Next milestones are independent security audit, Four.meme Partner Form confirmation on external auction `staticcall` inside `SealedOpenTradeModule.evaluate()`, official Registry listing for `module.trade.sealed_open` and preset `9100002`, and Zama mainnet migration when available.

## License

MIT — see [`LICENSE`](LICENSE) (`Copyright (c) 2026 sidecoo`).
