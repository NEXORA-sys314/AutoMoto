"use client";
import { useState } from "react";
import type { MakeInsight } from "@/lib/insights";
import { ils, makeHe } from "@/lib/i18n";

const ASK = "var(--chart-asking)", MKT = "var(--chart-market)";

/** Grouped bars: average market value vs average asking price, per manufacturer. */
export default function MarketChart({ data, compact = false }: { data: MakeInsight[]; compact?: boolean }) {
  const [hover, setHover] = useState<number | null>(null);
  const [table, setTable] = useState(false);
  const W = 640, H = compact ? 190 : 260, padT = 16, padB = 34, padX = 52;
  const max = Math.max(...data.map((d) => Math.max(d.avgAsking, d.avgMarket))) * 1.1;
  const step = Math.pow(10, Math.floor(Math.log10(max))) / 2;
  const ticks = Array.from({ length: Math.floor(max / step) + 1 }, (_, i) => i * step).filter((t, i, a) => a.length <= 6 || i % 2 === 0);
  const plotW = W - padX - 8, plotH = H - padT - padB;
  const gw = plotW / data.length, bw = Math.min(22, gw * 0.28);
  const y = (v: number) => padT + plotH - (v / max) * plotH;
  // RTL: first category on the right.
  const gx = (i: number) => W - 8 - gw * (i + 1);

  const bar = (x: number, v: number, fill: string) => {
    const top = y(v), h = padT + plotH - top, r = Math.min(4, h);
    return <path d={`M${x},${top + h} V${top + r} q0,-${r} ${r},-${r} h${bw - 2 * r} q${r},0 ${r},${r} V${top + h} Z`} fill={fill} />;
  };

  return (
    <div className="chart">
      <div className="legend" aria-hidden>
        <span><i style={{ background: MKT }} />שווי שוק ממוצע</span>
        <span><i style={{ background: ASK }} />מחיר מבוקש ממוצע</span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="השוואת מחיר מבוקש ממוצע לשווי שוק ממוצע לפי יצרן">
        {ticks.map((t) => (
          <g key={t}>
            <line className="gridline" x1={padX - 6} x2={W - 8} y1={y(t)} y2={y(t)} />
            <text className="axis-label" x={padX - 12} y={y(t) + 4} textAnchor="end">{t === 0 ? "0" : `${Math.round(t / 1000)}K`}</text>
          </g>
        ))}
        {data.map((d, i) => {
          const x0 = gx(i), cx = x0 + gw / 2;
          return (
            <g key={d.make} className="group" onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} onFocus={() => setHover(i)} onBlur={() => setHover(null)} tabIndex={0}>
              <rect className="hit" x={x0} y={padT} width={gw} height={plotH} rx={6} />
              {bar(cx + 1, d.avgMarket, MKT)}
              {bar(cx - 1 - bw, d.avgAsking, ASK)}
              <text className="cat-label" x={cx} y={H - 10} textAnchor="middle">{makeHe(d.make)}</text>
            </g>
          );
        })}
      </svg>
      {hover !== null && (() => {
        const d = data[hover];
        const left = ((gx(hover) + gw / 2) / W) * 100;
        return (
          <div className="tooltip" style={{ left: `${left}%`, top: `${(y(Math.max(d.avgAsking, d.avgMarket)) / H) * 100}%` }}>
            <b>{makeHe(d.make)} · {d.count} מודעות</b>
            <div><span><i style={{ background: MKT }} />שווי שוק</span><span className="num">{ils(d.avgMarket)}</span></div>
            <div><span><i style={{ background: ASK }} />מחיר מבוקש</span><span className="num">{ils(d.avgAsking)}</span></div>
            <div><span>פער</span><strong className="num">{d.avgDiscountPct >= 0 ? "−" : "+"}{Math.abs(d.avgDiscountPct).toFixed(1)}%</strong></div>
          </div>
        );
      })()}
      <button className="table-toggle" onClick={() => setTable(!table)}>{table ? "הסתרת טבלה" : "הצגה כטבלה"}</button>
      {table && (
        <table className="data-table">
          <thead><tr><th>יצרן</th><th>מודעות</th><th>שווי שוק</th><th>מחיר מבוקש</th><th>פער</th></tr></thead>
          <tbody>{data.map((d) => (
            <tr key={d.make}><td>{makeHe(d.make)}</td><td>{d.count}</td><td className="num">{ils(d.avgMarket)}</td><td className="num">{ils(d.avgAsking)}</td><td className="num">{d.avgDiscountPct.toFixed(1)}%</td></tr>
          ))}</tbody>
        </table>
      )}
    </div>
  );
}
