import { useState } from 'react';
import { LIVE_TESTNET_DEPLOY, OPENFOUR_SLOTS, POLICY } from '../lib/openfourData';
import {
  ALL_PHASES,
  evaluateTradeGate,
  PHASE_DESCRIPTIONS,
  type AuctionPhase,
  type CallerRole,
} from '../lib/phaseGate';

const CALLER_ROLES: readonly { value: CallerRole; label: string }[] = [
  { value: 'OPENING_BOOK', label: 'auction.book(token) — OpeningBook Clone' },
  { value: 'CREATOR', label: 'Token Creator EOA' },
  { value: 'EXTERNAL_TRADER', label: 'External Sniper / Public Wallet' },
  { value: 'WRONG_TOKEN', label: 'Wrong Token (ctx.token != boundToken)' },
  { value: 'AUCTION_VIEW_FAULT', label: 'Reverting / Malformed Auction staticcall' },
];

export function PresetExplorer() {
  const [selectedSlotIdx, setSelectedSlotIdx] = useState<number>(4); // Slot 3: SealedOpenTradeModule
  const [phase, setPhase] = useState<AuctionPhase>('OPEN');
  const [callerRole, setCallerRole] = useState<CallerRole>('EXTERNAL_TRADER');
  const [isBuy, setIsBuy] = useState<boolean>(true);
  const [pastDeadline, setPastDeadline] = useState<boolean>(false);

  const selectedSlot = OPENFOUR_SLOTS[selectedSlotIdx] ?? OPENFOUR_SLOTS[0]!;
  const gateResult = evaluateTradeGate({
    phase,
    callerRole,
    isBuy,
    pastStrictDeadline: pastDeadline,
  });

  return (
    <div className="section-stack">
      {/* Candid Fork-Deploy vs Official Approval & Partner Form Disclosure */}
      <section className="callout amber" aria-label="Deployment and Partner Review Disclosure">
        <strong>Developer Fork-Deploy vs. Official Four.meme Approval (Candid Disclosure):</strong> All OpenBell
        contracts are deployed live on <strong>BSC Testnet (Chain 97)</strong> and <strong>8/8 verified on Sourcify</strong>{' '}
        against our <strong>developer-owned</strong> OpenFour fork Registry (<code>0x0AF7EF917FbD4af0359606Ee524befd1Ea947ed4</code>)
        and Core (<code>0xAA5591d2481aDf733C869231F524E8ad38cAC1FB</code>) with preset <code>9100002</code> active.
        Listing <code>module.trade.sealed_open</code> and preset <code>9100002</code> on the official Four.meme Registry
        requires independent audit and Four.meme team review.{' '}
        <strong>Open Partner Form Question:</strong> Reviewers must confirm that the official Registry allows a Trade
        module&apos;s view-only <code>evaluate()</code> to read an external <code>OpeningAuction.phase(token)</code> via{' '}
        <code>staticcall</code>.
      </section>

      {/* OpenFour 6-Slot Architecture Map */}
      <section className="panel" aria-label="OpenFour 6-Slot Architecture Map">
        <div className="panel-header">
          <div>
            <h2 className="panel-title">OpenFour Preset #9100002 — 6-Slot Composition &amp; Submit Pack</h2>
            <p className="panel-subtitle">
              Reuses 4 official <code>bondingV1</code> slots (reference preset <code>{POLICY.referencePresetId}</code>)
              unmodified and adds 2 custom components: <code>SealedOpenTradeModule</code> +{' '}
              <code>SealedOpenPresetValidator</code>, orchestrated by atomic <code>OpeningLauncher</code>.
            </p>
          </div>
          <span className="pill pill-lime">OpenFour Guide §24 · SealedOpen 1.0.0</span>
        </div>

        <div className="slot-grid">
          {OPENFOUR_SLOTS.map((slot, idx) => {
            const kindClass =
              slot.origin === 'New Custom Slot'
                ? 'custom'
                : slot.origin === 'Reused Official bondingV1'
                  ? 'reused'
                  : slot.origin === 'External FHE Engine'
                    ? 'external'
                    : '';
            return (
              <button
                key={slot.slotIndex}
                type="button"
                className={`slot-card ${kindClass} ${selectedSlotIdx === idx ? 'active' : ''}`}
                onClick={() => setSelectedSlotIdx(idx)}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, width: '100%' }}>
                  <span className="mono" style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>
                    {slot.slotIndex}
                  </span>
                  <span
                    className={`pill ${
                      slot.origin === 'New Custom Slot'
                        ? 'pill-lime'
                        : slot.origin === 'Reused Official bondingV1'
                          ? 'pill-emerald'
                          : slot.origin === 'External FHE Engine'
                            ? 'pill-amber'
                            : 'pill-muted'
                    }`}
                  >
                    {slot.origin}
                  </span>
                </div>
                <div style={{ fontWeight: 700, fontSize: '0.88rem' }}>{slot.implementation}</div>
                <code style={{ fontSize: '0.72rem' }}>{slot.descriptorTag}</code>
              </button>
            );
          })}
        </div>

        <div className="callout lime" style={{ marginTop: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', marginBottom: 6 }}>
            <strong>
              {selectedSlot.slotIndex} · {selectedSlot.slotName} ({selectedSlot.implementation})
            </strong>
            <code>{selectedSlot.descriptorTag}</code>
          </div>
          <p style={{ margin: '0 0 6px' }}>{selectedSlot.summary}</p>
          <div className="mono" style={{ fontSize: '0.76rem', color: '#34d399' }}>
            Verification: {selectedSlot.verification}
          </div>
        </div>
      </section>

      {/* Live Phase Gate Tester */}
      <section className="panel" aria-label="Live SealedOpenTradeModule Phase Gate Tester">
        <div className="panel-header">
          <div>
            <h3 className="panel-title">Live Fail-Closed Phase Gate Tester (SealedOpenTradeModule.evaluate)</h3>
            <p className="panel-subtitle">
              Test every auction phase, caller role, trade direction, and strict expiry boundary (
              <code>block.timestamp &gt; closeAt + 600s</code>). Strictly view-only, zero fee tiers, raw-word staticcall
              decoding.
            </p>
          </div>
          <span className={`pill ${gateResult.allowed ? 'pill-emerald' : 'pill-red'}`}>
            {gateResult.allowed ? 'ALLOWED (allowed = true)' : 'BLOCKED (allowed = false)'}
          </span>
        </div>

        <div className="grid-2">
          <div className="section-stack" style={{ gap: 12 }}>
            <div>
              <label
                htmlFor="phase-select"
                className="mono"
                style={{ display: 'block', fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: 4 }}
              >
                AUCTION PHASE (OpeningAuction.phase(token))
              </label>
              <select
                id="phase-select"
                className="input-sm"
                style={{ padding: '7px 9px' }}
                value={phase}
                onChange={(e) => setPhase(e.target.value as AuctionPhase)}
              >
                {ALL_PHASES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: 4 }}>
                {PHASE_DESCRIPTIONS[phase]}
              </div>
            </div>

            <div>
              <label
                htmlFor="caller-select"
                className="mono"
                style={{ display: 'block', fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: 4 }}
              >
                TRADER / CONTEXT (ctx.trader, ctx.token)
              </label>
              <select
                id="caller-select"
                className="input-sm"
                style={{ padding: '7px 9px' }}
                value={callerRole}
                onChange={(e) => setCallerRole(e.target.value as CallerRole)}
              >
                {CALLER_ROLES.map((r) => (
                  <option key={r.value} value={r.value}>
                    {r.label}
                  </option>
                ))}
              </select>
            </div>

            <div style={{ display: 'flex', gap: 14, alignItems: 'center', flexWrap: 'wrap' }}>
              <div className="segmented" role="group" aria-label="Trade direction">
                <button type="button" className={isBuy ? 'active' : ''} onClick={() => setIsBuy(true)}>
                  Direction: BUY
                </button>
                <button type="button" className={!isBuy ? 'active' : ''} onClick={() => setIsBuy(false)}>
                  Direction: SELL
                </button>
              </div>

              <label
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  fontSize: '0.79rem',
                  fontFamily: 'var(--font-mono)',
                  cursor: 'pointer',
                }}
              >
                <input
                  type="checkbox"
                  checked={pastDeadline}
                  onChange={(e) => setPastDeadline(e.target.checked)}
                />
                block.timestamp &gt; closeAt + 600s
              </label>
            </div>
          </div>

          <div className={`callout ${gateResult.allowed ? 'emerald' : ''}`} style={{ borderColor: gateResult.allowed ? undefined : 'var(--accent-red-border)' }}>
            <div className="mono" style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginBottom: 6 }}>
              RETURNED OpenFourTypes.TradeResult
            </div>
            <div className="mono" style={{ fontSize: '0.82rem', display: 'grid', gap: 5 }}>
              <div>
                effectivePhase: <strong>{gateResult.effectivePhase}</strong>
              </div>
              <div>
                allowed:{' '}
                <strong style={{ color: gateResult.allowed ? '#34d399' : '#f87171' }}>
                  {String(gateResult.allowed)}
                </strong>
              </div>
              <div>
                minAmount / maxAmount: <code>{gateResult.minAmount}</code> / <code>{gateResult.maxAmount}</code>
              </div>
              <div>
                fees.length: <code>{gateResult.feeTiersCount}</code> (zero module fee tiers)
              </div>
              <div>
                revertData: <code>{gateResult.revertSelector ?? '0x (empty)'}</code>
              </div>
            </div>
            <p style={{ margin: '10px 0 0', fontSize: '0.82rem' }}>{gateResult.reason}</p>
          </div>
        </div>

        {/* Full 12-Phase Truth Matrix */}
        <div className="table-wrap" style={{ marginTop: 14 }}>
          <table>
            <thead>
              <tr>
                <th>Phase</th>
                <th>OpeningBook Buy</th>
                <th>OpeningBook Sell</th>
                <th>Public / Creator Buy</th>
                <th>Public / Creator Sell</th>
                <th>Gate Behavior</th>
              </tr>
            </thead>
            <tbody>
              {ALL_PHASES.map((p) => {
                const bookBuy = evaluateTradeGate({ phase: p, callerRole: 'OPENING_BOOK', isBuy: true, pastStrictDeadline: false });
                const bookSell = evaluateTradeGate({ phase: p, callerRole: 'OPENING_BOOK', isBuy: false, pastStrictDeadline: false });
                const pubBuy = evaluateTradeGate({ phase: p, callerRole: 'EXTERNAL_TRADER', isBuy: true, pastStrictDeadline: false });
                const pubSell = evaluateTradeGate({ phase: p, callerRole: 'EXTERNAL_TRADER', isBuy: false, pastStrictDeadline: false });
                return (
                  <tr
                    key={p}
                    style={p === phase ? { background: 'rgba(163, 230, 53, 0.07)' } : undefined}
                  >
                    <td className="mono" style={{ fontWeight: 600 }}>{p}</td>
                    <td>
                      <span className={`pill ${bookBuy.allowed ? 'pill-emerald' : 'pill-red'}`}>
                        {bookBuy.allowed ? 'ALLOW' : 'BLOCK'}
                      </span>
                    </td>
                    <td>
                      <span className={`pill ${bookSell.allowed ? 'pill-emerald' : 'pill-red'}`}>
                        {bookSell.allowed ? 'ALLOW' : 'BLOCK'}
                      </span>
                    </td>
                    <td>
                      <span className={`pill ${pubBuy.allowed ? 'pill-emerald' : 'pill-red'}`}>
                        {pubBuy.allowed ? 'ALLOW' : 'BLOCK'}
                      </span>
                    </td>
                    <td>
                      <span className={`pill ${pubSell.allowed ? 'pill-emerald' : 'pill-red'}`}>
                        {pubSell.allowed ? 'ALLOW' : 'BLOCK'}
                      </span>
                    </td>
                    <td style={{ color: 'var(--text-secondary)', fontSize: '0.78rem' }}>{PHASE_DESCRIPTIONS[p]}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* 96-Byte Flat Schema & Policy Constraints */}
      <section className="panel" aria-label="96-Byte Schema and Policy Bounds">
        <div className="panel-header">
          <div>
            <h3 className="panel-title">moduleEncodeSchema() &amp; SealedOpenPresetValidator Policy</h3>
            <p className="panel-subtitle">
              Tag hash: <code>{POLICY.tradeModuleHash}</code> · Flat ABI encoding: exactly <code>96 bytes</code>
            </p>
          </div>
        </div>

        <div className="grid-2">
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Field</th>
                  <th>ABI Type</th>
                  <th>Accepted Range</th>
                  <th>UI Default</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="mono">preparation</td>
                  <td className="mono">uint32</td>
                  <td className="mono">30 – 3,600 s</td>
                  <td className="mono">60 s</td>
                </tr>
                <tr>
                  <td className="mono">window</td>
                  <td className="mono">uint32</td>
                  <td className="mono">30 – 3,600 s</td>
                  <td className="mono">120 s</td>
                </tr>
                <tr>
                  <td className="mono">auction</td>
                  <td className="mono">address</td>
                  <td className="mono">Non-zero contract == expectedAuction</td>
                  <td className="mono">{LIVE_TESTNET_DEPLOY.contracts[3]!.address}</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Validated Policy Field</th>
                  <th>Pinned Requirement</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="mono">presetId</td>
                  <td className="mono">{POLICY.presetId}</td>
                </tr>
                <tr>
                  <td className="mono">quoteAsset</td>
                  <td className="mono">{POLICY.wbnb} (Testnet WBNB)</td>
                </tr>
                <tr>
                  <td className="mono">MAX_SUPPLY / SALE / RAISE</td>
                  <td className="mono">10B / 8B / 0.1 WBNB</td>
                </tr>
                <tr>
                  <td className="mono">Presale &amp; Anti-Sniper</td>
                  <td className="mono">presaleQuote = 0 · antiSniperEnabled = false</td>
                </tr>
                <tr>
                  <td className="mono">Sibling slot params</td>
                  <td className="mono">Token, Vault, Curve, Migrate, Custom = 0x</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
}
