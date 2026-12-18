# SealedOpen 1.0.0

OpenFour developer guide §24 · Four.meme track · BSC testnet, chain 97

| Submission field | Value |
| --- | --- |
| Developer-owned fork Registry (Chain 97) | `0x0AF7EF917FbD4af0359606Ee524befd1Ea947ed4` (tx `0x4b291ca6407191aa92d2350470c9bc9aed4d4ce7a35f90133156cbc090fd387a`, block `149224332`) |
| Developer-owned fork Core (Chain 97) | `0xAA5591d2481aDf733C869231F524E8ad38cAC1FB` (tx `0x79f5041d546e955c0471058aba43642ca8c3aa0c66ed69ae6719fb7bc0ddc916`, block `149224364`) |
| Preset ID | `9100002` on the developer Registry (`upsertPreset` tx `0x16de3ea62907c3a323825b9d51761e5afa11a469829f78873eafc7afa1e11ee0`, block `149224685`) |
| Reference preset | `bondingV1`, ID `1778027615722` |
| Trade implementation | [SealedOpenTradeModule](../src/SealedOpenTradeModule.sol) · `0xe2A1dC6AC46c9644e0941111650199D4F523BaB9` (Sourcify `match`, beacon `0xA946A0055a8E387c14E8707c3E3905c28774A9fE`, `upsertModule` tx `0x8edec0cfc451b8aa559a6bdeecb60d50e55f49314448ab2f23ba35e534b11856`) |
| Validator | [SealedOpenPresetValidator](../src/SealedOpenPresetValidator.sol) · `0x3639238BE14f8293B2e53eb3F9B9eFF47b681e2f` (Sourcify `exact_match`, constructor `expectedAuction = 0x9CcEB94Eff5859B29878A7074E94c8026778f376`) |
| OpeningAuction / Launcher / Book Impl | `0x9CcEB94Eff5859B29878A7074E94c8026778f376` / `0x1db3669C774b7Da8908fda6fD49BFA1c284C37C8` / `0x393F604E4901CA7Afba849d225Ac0b2E409e1c90` (all Sourcify `match`) |
| ConfidentialWBNB (`cWBNB`) | `0xfcB961e295F47D072f8CC7BD17236Eb7d3a3459E` (Sourcify `exact_match`) |
| Linked `callbook` libraries | `Orders` `0x169ABdF71d897cd634809A04f6d8F797E59DD0fF` (`match`) · `Clearing` `0x708AD61C2d1f64d1F1ECFb99d5610eEEF409Eac1` (`exact_match`) |
| Review status | Live on developer-owned BSC Testnet fork (8/8 Sourcify verified) + 63/63 tests & 5/5 mutants killed. Independent audit, partner approval and official Registry listing remain outstanding. |

The launch collects encrypted quantity and limit orders during a timed call auction. An isolated book buys the clearing volume from the standard curve in a single specified-amount purchase. Successful participants share its average cost. Ordinary curve trading then resumes. A failed launch releases the gate and returns escrow through the book's refund path. Reviewers should confirm that the official Registry permits a trade slot to read an external auction by static call.

## Composition

| Slot | Implementation | Descriptor tag |
| --- | --- | --- |
| ERC-20 | OpenFourToken | `token.standard` |
| Token · 0 | StandardTokenModule | `module.token.standard` |
| Vault · 1 | StandardVault | `module.vault.standard` |
| Curve · 2 | BondingCurveModule | `module.curve.bonding` |
| Trade · 3 | SealedOpenTradeModule | `module.trade.sealed_open` |
| Migrate · 4 | BondingPcsV2MigrateModule | `module.migrate.pcs_v2` |
| Custom data · 5 | Empty | Zero ID |

Reuse the reference preset's registered IDs for all unchanged slots. The new trade module key is `keccak256(bytes("module.trade.sealed_open"))`, or `0x1b8db13878ac53f155468886640dbab36b6dbef24b9d4f9cdf02aeec6d672334`. Its descriptor returns the first eight bytes of that hash, the tag and the Registry version captured by the instance at initialization.

## Creation

Sign the encoded Core request for the launcher as caller and use one atomic creation and registration transaction. Supply name, symbol, URI and salt through the standard OpenFour fields. Use the following [policy](../src/Policy.sol) with 18-decimal base and quote assets.

| Field | Value |
| --- | --- |
| Maximum supply | 10,000,000,000 tokens |
| Sale inventory | 8,000,000,000 tokens |
| Raise target | 0.1 WBNB |
| Quote | `0xae13d989daC2f0dEbFf460aC112a837C89BAa7cd` |
| Token, vault, curve, migrate and custom data params | Each `0x` |
| Presale and anti-sniper | Zero presale, anti-sniper disabled |

`moduleEncodeSchema()` returns kind `trade`, version 1. The required fields form exactly 96 bytes in flat ABI order.

| Field | ABI | Accepted values | UI default |
| --- | --- | --- | --- |
| `preparation` | `uint32` | 30–3,600 seconds inclusive | 60 |
| `window` | `uint32` | 30–3,600 seconds inclusive | 120 |
| `auction` | `address` | Deployed contract pinned by the validator | Deployment address |

The validator checks `TokenInitParams` and preset ID. Presale and anti-sniper live in the outer Core request. The Registry controls slot bindings. The supply table is separate launcher input, verified on registration.

**Mandatory signer & launcher notes (`OB-03` / `OB-04`)**:
- The Four.meme creation signer must only sign preset `9100002` payloads with `caller == address(OpeningLauncher)`, `presaleQuote == 0`, and `antiSniperEnabled == false`. Direct `core.createToken` calls that bypass `OpeningLauncher` with `antiSniperEnabled == true` or abandon `OpeningAuction.register()` remain permanently fail-closed in `Phase.UNREGISTERED` (zero bidder funds at risk).
- Because OpenFour Core records `msg.sender` as `RuntimeConfig.creator` / `TokenCreated.creator`, atomic launches record `OpeningLauncher` as `Core.creator`, while the actual human launcher is emitted in `OpeningAuction.Registered(..., payer)` and stored as `OpeningBook.sponsor`.
- Because OpenFour Core's signature binds `caller = address(OpeningLauncher)` rather than the outer EOA, callers should broadcast `OpeningLauncher.launch()` through a private RPC / MEV-protected relay to prevent mempool front-running of `requestId` and `tokenSalt`. `OpeningLauncher` accepts excess native BNB refunds from `core.createToken` only during `launch()` and forwards them back to `msg.sender`.

## Trading, fees and migration

* During preparation, order entry, clearing, decryption and unwrapping the module denies direct buys and sells. During execution only the token's registered book may buy. Neither a supplied timestamp nor a proof overrides this check.
* Once the auction reports `EXECUTED` or `REFUNDING`, the module accepts both directions with minimum zero and maximum `uint256.max`. The auction owns the strict expiry comparison, `block.timestamp > closeAt + deadline`. Trading can resume after expiry while refund delivery still awaits the wrapper's decryption proof. Core, vault and curve limits still apply.
* Each launch accepts at most 1,024 orders, capped at 2³⁰ lots per order. Three funded orders are required. Registration leaves at least one full lot outside the opening purchase to avoid migration during settlement.
* Trade adds zero fee tiers and has zero module fee share. The reference fork FeeRouter config advertises 50 bps protocol and 50 bps developer pool. Use the active preset fee preview and reconcile actual quote paid against `TradeExecuted`. See [fork measurements](OPENFOUR-FACTS.md) for the exact costs. The separate Callbook order fee is 0.0001 BNB and the launch bond is 0.005 BNB. Refunds return escrow principal. Keeper fees are retained.
* The inherited migration target is PancakeSwap V2. Index `MigrateExecuted` by token and preset. Match the migration tag ID and supported data version before decoding the PCS V2 payload with `abi.decode(encodedMigratedData, (address))` as the pair address. Preserve unknown versions for later decoding.

## Indexing and diagnostics

Start with Core's `TokenCreated`, match `encodedTags` to the bound instances and query `book(token)`. Scope `Opened`, `Submitted`, `Advanced`, `Claimed` and `Retried` by book and batch. For the purchase, match `TradeExecuted` by Core, token, book and direction. Compare requested and executed token amounts, the vault inventory delta, curve quote, fees and trader quote. Track `PhaseTransition` for the external venue separately from auction state.

`OpeningClosed(token)` is ABI-encoded in a rejected result. The fork Core may surface `CoreErrTradeRejected()` or `CoreErrBudgetNotExecutable()` instead. Read the auction phase to display the reason. `InvalidBinding()` identifies zero token or Core. `InvalidParams()` identifies invalid time or auction parameters. `UnsupportedPreset()` identifies a disallowed creation configuration.

## Security checklist

Run `forge test --match-contract GateTest` for the [checklist tests](../test/Gate.t.sol).

| Developer guide §§8, 19, 21 | Evidence |
| --- | --- |
| Single initialization and nonzero binding | Locked implementation, one initialization per clone, rejection of zero token and Core. OpenFour initializes new instances atomically. There are no subsequent state-changing entry points. |
| Context binding, immutable configuration | Wrong token and uninitialized instances reject. Raw params and version round-trip. Descriptor hash and schema order are checked. |
| View-only policy and ordinary rejection | Both directions and both trader roles across every phase. Tests inspect writes and exact error payloads. Reverted or malformed phase and book responses reject. |
| Fee bounds and recipients | The returned array is always empty. No fee or recipient is configurable. Tests assert zero tiers on all branches. |
| Cross-module checks | Wrong preset, wrong auction, timing boundaries, trailing bytes, quote, supply, sale, raise and unsupported slot payloads are tested. |

## Fork Verification & Deployment Artifacts

- Fork measurements (exact-amount buys for `T = 1, 5, 20, 40, 79`, full `C(t)` table `t = 1..79`, monotonicity proof for `C(t)/t` and `ceil(C(t)/1e12)/t`, and 32-level `N_k` verification gas): [docs/OPENFOUR-FACTS.md](OPENFOUR-FACTS.md).
- Architecture and implementation choices: [docs/DECISIONS.md](DECISIONS.md).
- Live BSC Testnet (Chain 97) deployment record (2026-12-18, deployer `0xC6135E0A4ccf4b2eD558ea201f59a61885B84B49`, `0.1` gwei):
  - `node script/core.cjs --testnet` deployed our developer-owned OpenFour proxies on Chain 97: Registry `0x0AF7EF917FbD4af0359606Ee524befd1Ea947ed4` (`0x4b291ca6407191aa92d2350470c9bc9aed4d4ce7a35f90133156cbc090fd387a`), FeeRouter `0x4abF5f2c80A6b9C7F09fcFD18997d634ca3590C6` (`0x0d661aedbce06df5fd0a10e29e41633cf4409d5ebfe49244665448167a394930`), CreateDeployer `0x64CFC79e42B793560AD0D5bA1F0607113a4C2eD3` (`0xee936c0a4ca3db5e6c41a07a47239b9b0dc577e27ad69457d42db5dd2b0e10a5`), Core `0xAA5591d2481aDf733C869231F524E8ad38cAC1FB` (`0x79f5041d546e955c0471058aba43642ca8c3aa0c66ed69ae6719fb7bc0ddc916`), and Tools `0x674e8D6C5544Ea5e0e1F2FCcbA18d9Eb1c6EE761` (`0x69966e14c49329ccfec2373a07a8660fe339cbc2b7b25c2193a46e937f3efd60`).
  - `forge script script/Deploy.s.sol:Deploy --rpc-url $RPC97 --broadcast` deployed all OpenBell contracts and registered `module.trade.sealed_open` and preset `9100002` on our fork Registry (`17,983,000` actual gas across 8 txs at `0.1` gwei; `23,748,668` estimated):
    - `Orders`: `0x169ABdF71d897cd634809A04f6d8F797E59DD0fF` (`0xcf3f80fd4a6afb2dffc94b9685d184ff702bbd6000718d6f1bd12ac962ae18c5`, block `149224635`, Sourcify `match`)
    - `Clearing`: `0x708AD61C2d1f64d1F1ECFb99d5610eEEF409Eac1` (`0xe4553e21906f297925cfc30907bdae58f46b4168e4108b17d9fcb540bc33956b`, block `149224641`, Sourcify `exact_match`)
    - `ConfidentialWBNB`: `0xfcB961e295F47D072f8CC7BD17236Eb7d3a3459E` (`0x0f443d7ed3a0bc67fc199ba80f211e10e56f54dfe824d5254d2a3de5f64adfe1`, block `149224648`, Sourcify `exact_match`)
    - `OpeningAuction`: `0x9CcEB94Eff5859B29878A7074E94c8026778f376` (`0x19ea4f5f7dcca7daf8e656b8ce83b80c5787b71e8759455c45ce1db0a5d985be`, block `149224657`, Sourcify `match`), deploying `OpeningLauncher` (`0x1db3669C774b7Da8908fda6fD49BFA1c284C37C8`, Sourcify `match`) and `OpeningBook` impl (`0x393F604E4901CA7Afba849d225Ac0b2E409e1c90`, Sourcify `match`)
    - `SealedOpenTradeModule`: `0xe2A1dC6AC46c9644e0941111650199D4F523BaB9` (`0x5c5aa5b3964006826e88ebdf42a9165395ebc09df88cc257caa59667a67aa937`, block `149224663`, Sourcify `match`)
    - `registry.upsertModule(module.trade.sealed_open)`: tx `0x8edec0cfc451b8aa559a6bdeecb60d50e55f49314448ab2f23ba35e534b11856` (block `149224670`, beacon `0xA946A0055a8E387c14E8707c3E3905c28774A9fE`)
    - `SealedOpenPresetValidator`: `0x3639238BE14f8293B2e53eb3F9B9eFF47b681e2f` (`0x6f2c0cd953dd0ab9608a27ba7ce304ab0ee66dc5594ec9d0781fb98b10726a55`, block `149224678`, Sourcify `exact_match`)
    - `registry.upsertPreset(9100002)`: tx `0x16de3ea62907c3a323825b9d51761e5afa11a469829f78873eafc7afa1e11ee0` (block `149224685`)

For submission attach the release commit, deployment addresses, creation and trading receipts, migration evidence when available, and the independent review report. The local fork Registry is developer-owned. Official registration requires Four.meme review.
