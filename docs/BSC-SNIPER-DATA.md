# BSC Mainnet Launch Telemetry (four.meme 72-Hour Study)

Empirical measurements collected on BNB Smart Chain Mainnet to ground OpenBell's threat model and batch sizing in observed launch behavior rather than assumptions.

## 1. Measurement Window & Definitions

- **Chain**: BNB Smart Chain Mainnet (chain ID 56)
- **Launch sniping window**: Blocks `139,445,529` to `140,021,132` (72 hours, 2026-12-15 14:57:55 to 2026-12-18 14:57:55 UTC+8)
- **Sandwich control window**: Trailing 24 hours (`139,829,206` to `140,021,132`), BNB reference price `432.5 USDT`
- **External buy definition**: Excludes the token creator address, the creation transaction `tx.from`, and buys executed inside the creation transaction itself. Window `N` spans from creation block (`N = 0`) through creation block `+ N` inclusive.
- **Quote currency scope**: BNB amounts cover BNB-quoted launches (78% of new four.meme tokens); non-BNB-quoted launches are counted in token totals only.

## 2. Headline Findings (four.meme, 9,367 New Tokens)

| Metric | Measured Value | Notes |
| --- | ---: | --- |
| New four.meme tokens observed (72h) | `9,367` | Full 72-hour cohort |
| Creator self-buy inside creation tx | `65.6%` | Largest source of opening price asymmetry; creator acquires the lowest-cost portion of the curve before any external transaction can execute |
| External non-creator buy in creation block (`N = 0`) | `2.4%` (`228` tokens) | Verified via block receipts (`tx` index > creation `tx` index) |
| External buy within 3 blocks (`N = 3`) | `3.6%` (`338` tokens) | Cumulative |
| External buy within 20 blocks (`N = 20`) | `5.0%` (`472` tokens) | Cumulative |
| Distinct external wallets in first 3 blocks (sniped cohort) | `P50 = 2`, `P90 = 5`, `P99 = 30`, `Max = 30` | Single-block max = `30`; P99 sits far below OpenBell's `1,024`-order batch ceiling |
| Distinct external wallets within 20 blocks (sniped cohort) | `P50 = 3`, `P90 = 13`, `P99 = 31`, `Max = 113` | Peak 20-block order count `152` vs `1,024` batch ceiling |
| Block-0 external buyer realized PnL (BNB-quoted, 101 tokens, 67 wallets) | `+25.5 BNB` (`60.9 BNB` cost, `86.5 BNB` curve sell proceeds) | Lower bound (curve sells only, excludes post-graduation PancakeSwap sells); `24.2 BNB` came from a single token, so per-launch profits are highly skewed |
| Later-buyer inflow on the same 101-token cohort | `483 BNB` (`413 BNB` curve sell proceeds) | Demonstrates capital inflow entering after block-0 positioning |
| Single-tx multi-wallet bundling (`N = 0` & `N <= 3`) | `0.0%` (`0` clusters) | Protocol structure does not exhibit same-transaction multi-wallet buys |
| Common-funder clustering among block-0 external buyers | `0.6%` (`2` clusters); `2.1%` (`11` clusters) in `N <= 3` | Lower bound (1-hop top-level transfer `>= 0.01 BNB` in prior 48h; incomplete trace) |
| Sniped tokens with at least one creator-funded block-0 buyer | `5.3%` (`12` of `228` tokens) | Lower bound on creator-linked multi-wallet positioning |

## 3. Classic DEX Sandwiches (Candid Control Measurement)

Across 24 hours of four.meme curve swaps (`35,948` trades) and graduated four.meme PancakeSwap V2 pools (`7` pools, `18,336` trades), strict same-sender / private-router sandwich detection found **`0` valid sandwiches** on four.meme (`1` weak-heuristic curve match with `$19.4` victim loss and `2` weak-heuristic Pancake V2 matches totaling `$16.7` victim loss). Accordingly, OpenBell frames **creator block-0 self-buy asymmetry and early-block curve sniping**—not classic post-launch sandwiches—as the primary threat on four.meme.

## 4. What OpenBell Changes vs. What It Does Not Eliminate

- **What OpenBell changes**:
  - Eliminates creator creation-transaction self-buy advantage (`presaleQuote = 0`, `antiSniperEnabled = false`, fail-closed `SealedOpenTradeModule` blocks all direct curve trades until the opening call auction settles or refunds).
  - Equalizes opening entry price: the creator and every external bidder submit sealed FHE orders `(q, L)` during the opening window and share the exact same uniform batch average cost `C(T) / T` on the bonding curve.
  - Handles observed peak demand cleanly: `P99 = 30` wallets (and even 20-block max `152` orders) fits comfortably inside the `1,024`-order batch cap.
- **What OpenBell does NOT eliminate**:
  - **Multi-wallet / coordinated bundling**: A funded actor who knows the launch schedule can still subscribe heavily across multiple wallets or satisfy the `m = 3` funded-order quorum. Those wallets still pay the exact same uniform clearing price as everyone else rather than front-running earlier along the curve.
  - **Post-opening market risk**: Once `OpeningBook` executes the single opening buy (`T <= 79` lots) and `SealedOpenTradeModule` opens normal curve trading, standard bonding-curve price impact and volatility apply.
