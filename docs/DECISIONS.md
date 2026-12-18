# Openbell Decisions

Normative references: `FOURMEME-SPEC.md` v0.3, `ENGINE-SPEC.md` v0.3, and `MATH.md` §9. Target completion date: 2027-01-10. All test and dry-run transactions stay on local Anvil forks; no real-network transactions or official OpenFour Registry listings are implied.

## 1. Dependencies and Repository Layout

- Engine dependency: sibling Callbook checkout pinned at commit `7297a09bd1116adab746881455fa665a03f0a2b8` via `remappings.txt` (no source copy-pasting).
- OpenFour interfaces: read-only upstream interface tree at `079a45e9c3358c9f357c84f336c7d915c9f0e9fc`.
- One `OpeningAuction` registry serves all launches. Each token receives an isolated `OpeningBook` EIP-1167 clone (single batch `id = 1`) and a dedicated `LotWrapper` (`decimals = 0`, `rate = 1e26 = Policy.LOT`).

## 2. Review of `wip-wo02` Commit (`a82febe`) — Keep / Fix / Add

After reading the 3 commits on `main` (`e5bbe28`, `ff1d52f`, `34c05fc`) and every file on `wip-wo02` (`a82febe`), we made the following explicit keep/fix/add decisions:

| File / Area | Decision | Rationale |
| --- | --- | --- |
| `src/Policy.sol`, `src/SealedOpenTradeModule.sol`, `src/SealedOpenPresetValidator.sol` | **Keep** | Clean fail-closed trade gate, exact 96-byte schema, full OpenFour security checklist coverage (`test/Gate.t.sol`, 11/11 passing). |
| `src/LotWrapper.sol`, `src/OpenFour.sol`, `src/OpeningAuction.sol`, `src/OpeningLauncher.sol` | **Keep** | Clean clone-safe initialization, exact `tokens()` tuple offset decode verified on fork, atomic `createToken + register`, proper `payer` propagation so unused bond and WBNB dust return to the launch caller instead of `OpeningLauncher`. |
| `src/OpeningBook.sol` | **Fix (hardened)** | Kept core architecture (reserve ceiling `T * p_{k*}` on unwrap, verify exact WBNB spent, token delta, and vault inventory delta in `_execute`, install `charged = ceil(gross / UNIT)`, rewrap `ceiling - charged`, refund `dust < UNIT` WBNB to `sponsor`). Added defensive `remainingForSale() <= lots * Policy.LOT` check inside `_cost()` so an unexpected external inventory depletion cleanly routes to `ABORTING -> REFUNDING` with rewrap instead of reverting inside `_execute`. |
| `test/Opening.t.sol` & `test/Flow.sol` | **Keep + Expand** | Retained all 21 unit/flow tests; added 4 tests covering non-creator registration rejection, viewer disclosure before/after settlement, post-settlement trading resumption, and full-stage HCU profiling (`test_hcuFullProfile`). |
| `test/Differential.t.sol` | **Keep** | Verified 200+ randomized fuzz runs plus deterministic rounding and wrong-tier cases against an independent streaming remainder model. |
| `test/Probe.fork.sol` | **Fix** | Fixed Solc `view` mutability warning on `_event`, parameterized `FORK_RPC` (default `http://127.0.0.1:8551`). |
| `test/Fork.fork.sol` | **Add** | Added complete 20-test chain-97 fork integration suite extending `Flow` against our fork-deployed OpenFour Core, plus OpenFour-specific tests for all-phase trade gate blocking, post-settlement buy+sell resumption, post-refund buy+sell resumption, and live 32-level `N_k` verification. Uses `fhevm.createSelectFork(chain)` so `@fhevm/forge` provisions the real chain-97 FHEVM stack cleanly. |
| `script/core.cjs`, `script/proxy.cjs`, `script/Deploy.s.sol` | **Fix** | Parameterized fork RPC to port `8551` (never touching 8545/8549/8631); added `{ staticNetwork: true, cacheTimeout: -1 }` to local `JsonRpcProvider` in `core.cjs` to prevent ethers v6 cached-nonce collisions on fast Anvil automine; updated `proxy.cjs` to prioritize fast BSC testnet seed nodes at a recent pinned block with disk caching and fallback; expanded `Deploy.s.sol` to support fork dry-run via `DEPLOY_META` and log all 6 deployed addresses. |
| `script/mutate.cjs` | **Add** | Added deterministic 5-mutant suite covering fail-open trade gate (error and window), payment rounding (floor vs ceiling), cost re-check removal, and wrong-tier supply upper-bound removal, with SHA-256 restore verification. |

## 3. Design & Mechanism Choices

- **Ceiling unwrap + post-execution rewrap**: `LaunchBook` checks that `_cost(T, p_{k*})` matches between `requestUnwrap` and `execute`. `OpeningBook._cost` returns the escrow ceiling `T * p_{k*}` (after confirming `gross <= T * p_{k*} * UNIT` and `remainingForSale > T * LOT`), unwrapping `T * p_{k*}` cWBNB. In `_execute`, `OpeningBook` pays the exact wei `gross`, sets `batches[1].cost = charged = ceil(gross / UNIT)`, rewraps `ceiling - charged` cWBNB directly back into the refund pool, and transfers `dust = charged * UNIT - gross` (`< 1e12` wei) in WBNB to `sponsor`. Total cWBNB remaining in the book equals `totalEscrow - charged`, matching total refunds exactly.
- **Safety cap below migration**: `Policy.CAP = SALE / LOT - 1 = 79` guarantees at least `100,000,000e18` tokens remain unsold on the bonding curve after the opening batch, preventing accidental `SoldOut` / PancakeSwap V2 migration during opening settlement.
- **Single-authority fail-closed gate**: `SealedOpenTradeModule` is strictly view-only and delegates phase and strict expiry (`block.timestamp > closeAt + deadline`) to `OpeningAuction.phase(token)`. Raw 32-byte word decoding ensures reverting or malformed external responses return ordinary `allowed = false` with `OpeningClosed(token)`.
- **Strict preset scope**: Only `bondingV1` parameters (`MAX_SUPPLY = 10B`, `SALE = 8B`, `RAISE = 0.1 WBNB`, zero presale, no anti-sniper, empty custom data) are admitted. Presets with fixed per-trade fees are excluded because `C(t)/t` must be non-decreasing.
- **Clone-safe FHE setup**: `OpeningBook` clones inherit `CallbookBook._initialize`, which calls `FHE.setCoprocessor(ZamaConfig.getCoprocessorConfig())` in clone storage (clones do not execute constructors). `LotWrapper` and `ConfidentialWBNB` are deployed directly with `new` and inherit `ZamaMultiChainConfig`.

## 4. Fork Tooling Notes

- Anvil default accounts on chain 97 (notably account #3) carry live EIP-7702 sweepers. All fork deployment and test accounts use freshly generated throwaway keys (`ethers.Wallet.createRandom()` in `core.cjs`; `keccak256("fresh-bidder", i)` in `Flow.sol`).
- Public archive endpoints prune historical blocks aggressively; pinning a recent block (`149191500`) behind a local disk-caching proxy (`script/proxy.cjs`) backed by BSC testnet seed nodes eliminates 408/4444 timeouts during heavy FHEVM fork runs.
- `anvil --base-fee 0` is required on fork runs when upstream `fork-from-chain.js` submits legacy `0.1 gwei` transactions so EIP-1559 base fee increases do not stall subsequent deployment transactions.
