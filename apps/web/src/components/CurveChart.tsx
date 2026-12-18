import { POLICY, SUPPLY_TABLE } from '../lib/openfourData';
import type { SettlementSimulation } from '../lib/curveEngine';

interface CurveChartProps {
  readonly simulation: SettlementSimulation;
}

export function CurveChart({ simulation }: CurveChartProps) {
  const width = 620;
  const height = 270;
  const padL = 46;
  const padR = 18;
  const padT = 20;
  const padB = 38;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const maxDemand = Math.max(85, ...simulation.demandCurve);
  const yMax = Math.ceil(maxDemand / 10) * 10;

  const xOf = (k: number) => padL + (k / 31) * plotW;
  const yOf = (lots: number) => padT + plotH - (Math.min(lots, yMax) / yMax) * plotH;

  // Step polyline for supply table N_0..N_31
  const supplyPath = SUPPLY_TABLE.map((t, i) => {
    const x = xOf(t.k).toFixed(1);
    const y = yOf(t.supplyLots).toFixed(1);
    if (i === 0) return `M ${x} ${y}`;
    const prevY = yOf(SUPPLY_TABLE[i - 1]!.supplyLots).toFixed(1);
    return `L ${x} ${prevY} L ${x} ${y}`;
  }).join(' ');

  // Step polyline for cumulative funded demand DL_0..DL_31
  const demandPath = simulation.demandCurve
    .map((d, k) => {
      const x = xOf(k).toFixed(1);
      const y = yOf(d).toFixed(1);
      if (k === 0) return `M ${x} ${y}`;
      const prevY = yOf(simulation.demandCurve[k - 1]!).toFixed(1);
      return `L ${x} ${prevY} L ${x} ${y}`;
    })
    .join(' ');

  const capY = yOf(POLICY.capLots);
  const clearX = xOf(simulation.clearing.kStar);
  const clearY = yOf(simulation.clearing.volume);
  const yTicks = [0, Math.round(yMax * 0.25), Math.round(yMax * 0.5), POLICY.capLots, yMax].filter(
    (v, idx, arr) => arr.indexOf(v) === idx,
  );
  const xTicks = [0, 5, 10, 14, 20, 25, 31];

  return (
    <div className="chart-box">
      <svg
        className="chart-svg"
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label="32-tier OpenFour bonding-curve supply N_k versus encrypted cumulative demand DL_k"
      >
        {/* Horizontal gridlines */}
        {yTicks.map((tick) => {
          const y = yOf(tick);
          const isCap = tick === POLICY.capLots;
          return (
            <g key={tick}>
              <line
                x1={padL}
                y1={y}
                x2={width - padR}
                y2={y}
                stroke={isCap ? '#f59e0b' : '#242e2b'}
                strokeWidth={isCap ? 1.2 : 1}
                strokeDasharray={isCap ? '5 4' : undefined}
              />
              <text
                x={padL - 7}
                y={y + 3.5}
                textAnchor="end"
                fill={isCap ? '#fbbf24' : '#788680'}
                fontSize="10"
                fontFamily="ui-monospace, Consolas, monospace"
              >
                {tick}
              </text>
            </g>
          );
        })}

        {/* CAP label */}
        <text
          x={width - padR - 4}
          y={capY - 5}
          textAnchor="end"
          fill="#fbbf24"
          fontSize="10"
          fontFamily="ui-monospace, Consolas, monospace"
        >
          SAFETY CAP = 79 LOTS (≥1 LOT UNSOLD)
        </text>

        {/* X axis ticks */}
        {xTicks.map((k) => {
          const x = xOf(k);
          return (
            <g key={k}>
              <line x1={x} y1={padT + plotH} x2={x} y2={padT + plotH + 4} stroke="#354440" />
              <text
                x={x}
                y={height - 18}
                textAnchor="middle"
                fill="#788680"
                fontSize="10"
                fontFamily="ui-monospace, Consolas, monospace"
              >
                L{k}
              </text>
              <text
                x={x}
                y={height - 6}
                textAnchor="middle"
                fill="#5e6b66"
                fontSize="9"
                fontFamily="ui-monospace, Consolas, monospace"
              >
                {SUPPLY_TABLE[k]!.priceUnits}
              </text>
            </g>
          );
        })}

        {/* Supply curve N_k */}
        <path d={supplyPath} fill="none" stroke="#10b981" strokeWidth="2.2" />

        {/* Cumulative demand DL_k */}
        <path d={demandPath} fill="none" stroke="#a3e635" strokeWidth="2.2" />

        {/* Clearing marker */}
        {simulation.clearing.ok && (
          <g>
            <line
              x1={clearX}
              y1={padT}
              x2={clearX}
              y2={padT + plotH}
              stroke="#a3e635"
              strokeWidth="1"
              strokeDasharray="3 3"
              opacity="0.7"
            />
            <circle cx={clearX} cy={clearY} r="5.5" fill="#0e1111" stroke="#a3e635" strokeWidth="2.5" />
            <rect
              x={Math.min(clearX + 8, width - 196)}
              y={Math.max(padT + 4, clearY - 26)}
              width="184"
              height="32"
              rx="4"
              fill="#141919"
              stroke="#a3e635"
              strokeWidth="1"
            />
            <text
              x={Math.min(clearX + 15, width - 189)}
              y={Math.max(padT + 17, clearY - 13)}
              fill="#a3e635"
              fontSize="10"
              fontWeight="700"
              fontFamily="ui-monospace, Consolas, monospace"
            >
              k* = {simulation.clearing.kStar} (p={SUPPLY_TABLE[simulation.clearing.kStar]!.priceUnits}) · T = {simulation.clearing.volume}
            </text>
            <text
              x={Math.min(clearX + 15, width - 189)}
              y={Math.max(padT + 29, clearY - 1)}
              fill="#f3f4ef"
              fontSize="9.5"
              fontFamily="ui-monospace, Consolas, monospace"
            >
              {simulation.outcomeKind === 'TIMEOUT_REWRAP_REFUND'
                ? 'TIMED OUT → REWRAPPED'
                : `avg ${simulation.batchAvgUnitsPerLot.toFixed(2)} cWBNB/lot`}
            </text>
          </g>
        )}

        {!simulation.clearing.ok && (
          <g>
            <rect
              x={padL + 14}
              y={padT + 14}
              width="255"
              height="28"
              rx="4"
              fill="#141919"
              stroke="#ef4444"
              strokeWidth="1"
            />
            <text
              x={padL + 24}
              y={padT + 32}
              fill="#f87171"
              fontSize="10.5"
              fontWeight="700"
              fontFamily="ui-monospace, Consolas, monospace"
            >
              NO CLEAR · MASKED TUPLE (ok = false)
            </text>
          </g>
        )}
      </svg>

      <div className="chart-legend">
        <span>
          <span className="legend-dot" style={{ background: '#10b981' }} />
          On-Chain Verified Supply N_k (lots)
        </span>
        <span>
          <span className="legend-dot" style={{ background: '#a3e635' }} />
          Sealed Cumulative Demand DL_k (lots)
        </span>
        <span>
          <span className="legend-dot" style={{ background: '#f59e0b' }} />
          Safety Cap (79 lots · 1 lot left unsold)
        </span>
      </div>
    </div>
  );
}
