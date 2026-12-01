import { useMemo, useRef, useState } from "react";

import { accountLabel } from "../api";
import { compact, nearestIndex, niceTicks, SERIES, shortMonth, stack, trend } from "../charts";
import { eur } from "../format";

const W = 360;
const H = 220;
const PAD = { top: 8, right: 4, bottom: 20, left: 32 };

export function WealthChart({ rows, from }: { rows: { month: string; balances: Record<string, number> }[]; from: string }) {
  const [hover, setHover] = useState<number | null>(null);
  const [showTrend, setShowTrend] = useState(false);
  const svg = useRef<SVGSVGElement>(null);

  const accounts = SERIES.filter((s) => rows.some((r) => r.balances[s.id] !== undefined));
  const points = useMemo(
    () =>
      stack(
        rows,
        accounts.map((a) => a.id),
      ).filter((p) => p.month >= from),
    [rows, from, accounts],
  );
  if (points.length < 2) return <p className="muted">Zu wenig Daten.</p>;

  const ticks = niceTicks(Math.max(...points.map((p) => p.total)));
  const top = ticks[ticks.length - 1];
  const iw = W - PAD.left - PAD.right;
  const ih = H - PAD.top - PAD.bottom;
  const xs = points.map((_, i) => PAD.left + (i / (points.length - 1)) * iw);
  const y = (v: number) => PAD.top + ih - (v / top) * ih;

  const area = (id: string) => {
    const upper = points.map((p, i) => `${xs[i]},${y(p.bands[id][1])}`);
    const lower = points.map((p, i) => `${xs[i]},${y(p.bands[id][0])}`).reverse();
    return `M${upper.join("L")}L${lower.join("L")}Z`;
  };
  const line = (id: string) => `M${points.map((p, i) => `${xs[i]},${y(p.bands[id][1])}`).join("L")}`;
  const trendLine = trend(points.map((p) => p.total));
  const yearTicks = points
    .map((p, i) => ({ p, i }))
    .filter(({ p }) => p.month.endsWith("-01"))
    .filter(({ i }) => xs[i] - PAD.left > 12);

  const onMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const box = svg.current?.getBoundingClientRect();
    if (!box) return;
    setHover(nearestIndex(((e.clientX - box.left) / box.width) * W, xs));
  };
  const h = hover === null ? null : points[hover];

  return (
    <div className="chart">
      <div className="legend">
        {[...accounts].reverse().map((a) => (
          <span key={a.id}>
            <i style={{ background: a.color }} />
            {accountLabel(a.id)}
          </span>
        ))}
        <button type="button" className={`chip-btn ${showTrend ? "active" : ""}`} onClick={() => setShowTrend(!showTrend)}>
          Trend
        </button>
      </div>
      <div className="chart-box">
        <svg
          ref={svg}
          viewBox={`0 0 ${W} ${H}`}
          role="img"
          aria-label="Vermögen je Konto über die Zeit"
          onPointerMove={onMove}
          onPointerDown={onMove}
          onPointerLeave={() => setHover(null)}
        >
          {ticks.map((t) => (
            <g key={t}>
              <line x1={PAD.left} x2={W - PAD.right} y1={y(t)} y2={y(t)} className="grid" />
              <text x={PAD.left - 6} y={y(t) + 3} className="axis" textAnchor="end">
                {compact(t)}
              </text>
            </g>
          ))}
          {yearTicks.map(({ p, i }) => (
            <text key={p.month} x={xs[i]} y={H - 6} className="axis" textAnchor="middle">
              {p.month.slice(0, 4)}
            </text>
          ))}
          {accounts.map((a) => (
            <g key={a.id}>
              <path d={area(a.id)} fill={a.color} fillOpacity={0.28} />
              <path d={line(a.id)} stroke={a.color} strokeWidth={2} fill="none" strokeLinejoin="round" />
            </g>
          ))}
          {showTrend && trendLine && (
            <line x1={xs[0]} x2={xs[xs.length - 1]} y1={y(trendLine[0])} y2={y(trendLine[1])} className="trend" />
          )}
          {h && hover !== null && (
            <g>
              <line x1={xs[hover]} x2={xs[hover]} y1={PAD.top} y2={PAD.top + ih} className="crosshair" />
              {accounts.map((a) => (
                <circle key={a.id} cx={xs[hover]} cy={y(h.bands[a.id][1])} r={3.5} fill={a.color} className="dot-ring" />
              ))}
            </g>
          )}
        </svg>
        {h && hover !== null && (
          <div className={`tooltip ${hover > points.length / 2 ? "left" : ""}`} style={{ left: `${(xs[hover] / W) * 100}%` }}>
            <div className="tooltip-head">
              <span>{shortMonth(h.month)}</span>
              <span className="mono">{eur(h.total, true)}</span>
            </div>
            {[...accounts].reverse().map((a) => (
              <div key={a.id} className="tooltip-row">
                <span>
                  <i style={{ background: a.color }} />
                  {accountLabel(a.id)}
                </span>
                <span className="mono">{eur(h.values[a.id], true)}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
