import { useState } from 'react';
import { EvidenceLedger } from './components/EvidenceLedger';
import { OpeningSimulator } from './components/OpeningSimulator';
import { PresetExplorer } from './components/PresetExplorer';
import { VisibilityMatrix } from './components/VisibilityMatrix';
import { BSC_TELEMETRY, formatNumber, POLICY } from './lib/openfourData';

type ConsoleTab = 'simulator' | 'preset' | 'visibility' | 'evidence';

const TABS: readonly { id: ConsoleTab; index: string; label: string }[] = [
  { id: 'simulator', index: '01', label: 'Opening Simulator (T=1..79)' },
  { id: 'preset', index: '02', label: 'OpenFour Preset & Phase Gate' },
  { id: 'visibility', index: '03', label: 'Selective Visibility Matrix' },
  { id: 'evidence', index: '04', label: 'Evidence, Fork Proofs & HCU' },
];

export function App() {
  const [activeTab, setActiveTab] = useState<ConsoleTab>('simulator');

  return (
    <div className="app-shell">
      {/* Top Sticky Header */}
      <header className="site-header">
        <div className="container header-inner">
          <div className="brand-group">
            <div className="brand-mark" aria-hidden="true">
              <svg width="20" height="20" viewBox="0 0 32 32" fill="none">
                <path
                  d="M16 4c-4.7 0-8.5 3.8-8.5 8.5v5.7L5.5 21v1.8h21V21l-2-2.8v-5.7C24.5 7.8 20.7 4 16 4Z"
                  stroke="#a3e635"
                  strokeWidth="2.2"
                  strokeLinejoin="round"
                />
                <path
                  d="M12.5 25.5a3.5 3.5 0 0 0 7 0"
                  stroke="#10b981"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                />
              </svg>
            </div>
            <div>
              <div className="brand-title">
                <span>OpenBell</span>
                <span className="pill pill-lime">PRESET #9100002</span>
                <span className="pill pill-emerald">OPENFOUR · ZAMA FHEVM</span>
              </div>
              <div className="brand-sub">Sealed Bonding-Curve Opening Bell Console · Live BSC Testnet (Chain 97)</div>
            </div>
          </div>

          <nav className="header-actions" aria-label="External project links">
            <a className="ext-link" href={POLICY.liveUrl} target="_blank" rel="noreferrer">
              openbell.sidecoo.com ↗
            </a>
            <a className="ext-link" href={POLICY.githubUrl} target="_blank" rel="noreferrer">
              GitHub · boowenchen/openbell ↗
            </a>
            <a className="ext-link" href={POLICY.demoVideoUrl} target="_blank" rel="noopener noreferrer">
              Demo Video ↗
            </a>
          </nav>
        </div>
      </header>

      {/* Hero + Real BSC 72h four.meme Telemetry Banner */}
      <section className="hero-band">
        <div className="container">
          <div className="hero-top">
            <div className="hero-copy">
              <div className="hero-kicker">BNB Chain Privacy Hackathon · Four.meme Track</div>
              <h1>Encrypted Opening Call Auction for OpenFour Bonding Curves</h1>
              <p>
                Locks direct curve trading fail-closed during launch, clears sealed FHE bids across 32 verified supply
                tiers (<code>T &lt;= 79</code> lots), executes one exact-amount OpenFour Core purchase, and settles
                every winning buyer—creator and public alike—at the exact same uniform average cost{' '}
                <code>C(T) / T</code>.
              </p>
            </div>
            <div className="hero-status-box">
              <strong>Live on BSC Testnet (Chain 97) · 8/8 Sourcify Verified</strong>
              Deployed on our developer-owned Chain-97 OpenFour fork Registry (<code>0x0AF7…7ed4</code>) with all 8
              OpenBell &amp; <code>callbook</code> contracts verified on Sourcify. This static console runs an exact
              client-side mirror of <code>OpeningBook</code> &amp; <code>SealedOpenTradeModule</code>. Unaudited
              prototype; awaiting official Four.meme Registry approval.
            </div>
          </div>

          <div className="telemetry-panel" aria-label="Real BSC Mainnet 72-Hour four.meme Telemetry">
            <div className="telemetry-head">
              <h2>Empirical Grounding · {BSC_TELEMETRY.windowLabel}</h2>
              <span className="pill">Source: docs/BSC-SNIPER-DATA.md · {formatNumber(BSC_TELEMETRY.tokensObserved)} four.meme tokens</span>
            </div>

            <div className="telemetry-grid">
              <div className="stat-card">
                <div className="stat-label">CREATOR SELF-BUY (TX 0)</div>
                <div className="stat-value amber">{BSC_TELEMETRY.creatorSelfBuyPct}</div>
                <div className="stat-sub">Bought inside creation tx at curve floor</div>
              </div>
              <div className="stat-card">
                <div className="stat-label">EXTERNAL SNIPES (B0 / B3 / B20)</div>
                <div className="stat-value lime">
                  {BSC_TELEMETRY.externalSnipeB0Pct} / {BSC_TELEMETRY.externalSnipeB3Pct} /{' '}
                  {BSC_TELEMETRY.externalSnipeB20Pct}
                </div>
                <div className="stat-sub">228 / 338 / 472 tokens hit externally</div>
              </div>
              <div className="stat-card">
                <div className="stat-label">BLOCK-0 EXTERNAL PNL</div>
                <div className="stat-value">{BSC_TELEMETRY.block0ExternalPnlBnb}</div>
                <div className="stat-sub">Lower bound (curve sells; 24.2 BNB single token)</div>
              </div>
              <div className="stat-card">
                <div className="stat-label">LATE-BUYER INFLOW</div>
                <div className="stat-value">{BSC_TELEMETRY.lateBuyerInflowBnb}</div>
                <div className="stat-sub">Same 101 BNB-quoted sniped cohort</div>
              </div>
              <div className="stat-card">
                <div className="stat-label">P99 WALLETS (FIRST 3 BLOCKS)</div>
                <div className="stat-value emerald">
                  {BSC_TELEMETRY.first3BlocksP99Wallets} vs {formatNumber(BSC_TELEMETRY.batchCapacity)}
                </div>
                <div className="stat-sub">Fits comfortably inside 1,024-order batch cap</div>
              </div>
            </div>

            <div className="candid-split">
              <div className="candid-box changes">
                <strong>What OpenBell Changes</strong>
                Eliminates creator block-0 front-running (<code>presaleQuote = 0</code>, fail-closed gate) and enforces
                one uniform opening entry price <code>C(T)/T</code> across every winning bidder in the launch window.
              </div>
              <div className="candid-box limits">
                <strong>What OpenBell Does NOT Eliminate (Candid Limit)</strong>
                Does not eliminate coordinated multi-wallet bundling or Sybil bidding: funded clusters can still
                subscribe heavily or meet <code>m = 3</code> funded orders, but they pay the exact same uniform price as
                everyone else.
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Primary Console Tabs */}
      <div className="tab-bar-wrap">
        <div className="container">
          <div className="tab-bar" role="tablist" aria-label="OpenBell Console Modules">
            {TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={activeTab === tab.id}
                className="tab-btn"
                onClick={() => setActiveTab(tab.id)}
              >
                <span className="tab-index">{tab.index}</span>
                <span>{tab.label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main Module Viewport */}
      <main className="main-content">
        <div className="container">
          {activeTab === 'simulator' && <OpeningSimulator />}
          {activeTab === 'preset' && <PresetExplorer />}
          {activeTab === 'visibility' && <VisibilityMatrix />}
          {activeTab === 'evidence' && <EvidenceLedger />}
        </div>
      </main>

      {/* Footer */}
      <footer className="site-footer">
        <div className="container footer-inner">
          <div>
            <strong style={{ color: 'var(--text-primary)' }}>OpenBell</strong> · Encrypted OpenFour Bonding-Curve
            Opening Call Auction · MIT License (Copyright © 2026 sidecoo)
            <div style={{ marginTop: 4 }}>
              Built on the shared <code>callbook</code> FHE clearing engine (<code>Mode.Curve</code>) and Zama fhEVM.
              Live on developer-owned BSC Testnet (Chain 97) fork Core/Registry (8/8 Sourcify verified); awaiting
              independent audit and official Four.meme review.
            </div>
          </div>
          <div className="footer-links">
            <a href={POLICY.liveUrl} target="_blank" rel="noreferrer">
              {POLICY.liveUrl}
            </a>
            <a href={POLICY.githubUrl} target="_blank" rel="noreferrer">
              {POLICY.githubUrl}
            </a>
            <a href={POLICY.demoVideoUrl} target="_blank" rel="noopener noreferrer">
              Demo Video ↗
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
