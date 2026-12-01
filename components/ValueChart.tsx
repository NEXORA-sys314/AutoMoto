"use client";
import Link from "next/link";
import { useState } from "react";
import { ils, kmFmt } from "@/lib/i18n";

export interface Point { id: string; price: number; km: number; year: number; hand?: number; close: boolean }

/**
 * Where the user's car stands: comparable cars for sale (price vs mileage, or vs year
 * when mileage is mostly unknown), the fair price range as a band, and the user's car
 * at its recommended price.
 */
export default function ValueChart({ points, mine, low, high }: {
  points: Point[]; mine: { price: number; km?: number; year: number }; low: number; high: number;
}) {
  const [hover, setHover] = useState<Point | null>(null);
  const withKm = points.filter((p) => p.km > 0);
  const byKm = !!mine.km && withKm.length >= 3;
  const pts = byKm ? withKm : points;
  const xv = (p: { km?: number; year: number }) => (byKm ? p.km ?? 0 : p.year);

  const W = 680, H = 250, padT = 18, padB = 40, padL = 58, padR = 16;
  const xs = [...pts.map(xv), xv(mine)];
  const ys = [...pts.map((p) => p.price), mine.price, low, high];
  let x0 = Math.min(...xs), x1 = Math.max(...xs);
  if (x1 - x0 < (byKm ? 20000 : 2)) { x0 -= byKm ? 10000 : 1; x1 += byKm ? 10000 : 1; }
  const xPad = (x1 - x0) * 0.06; x0 = Math.max(0, x0 - xPad); x1 += xPad;
  let y0 = Math.min(...ys) * 0.9, y1 = Math.max(...ys) * 1.06;
  const step = Math.pow(10, Math.floor(Math.log10(y1 - y0))) / (y1 - y0 < 2.5 * Math.pow(10, Math.floor(Math.log10(y1 - y0))) ? 4 : 2);
  y0 = Math.floor(y0 / step) * step; y1 = Math.ceil(y1 / step) * step;
  const plotW = W - padL - padR, plotH = H - padT - padB;
  const X = (v: number) => padL + ((v - x0) / (x1 - x0)) * plotW;
  const Y = (v: number) => padT + plotH - ((v - y0) / (y1 - y0)) * plotH;
  const yTicks = Array.from({ length: Math.round((y1 - y0) / step) + 1 }, (_, i) => y0 + i * step).filter((_, i, a) => a.length <= 7 || i % 2 === 0);
  const xTicks = byKm
    ? Array.from({ length: 5 }, (_, i) => x0 + ((x1 - x0) * i) / 4).map((v) => Math.round(v / 10000) * 10000)
    : Array.from({ length: Math.floor(x1) - Math.ceil(x0) + 1 }, (_, i) => Math.ceil(x0) + i);
  const mx = X(xv(mine)), my = Y(mine.price);
  const labelLeft = mx > W - 170; // keep the label inside the plot

  return (
    <div className="vchart">
      <div className="vchart__legend" aria-hidden>
        <span><i className="dot dot--mine" />הרכב שלך במחיר המומלץ</span>
        <span><i className="dot dot--close" />רכבים דומים בשנתון קרוב</span>
        <span><i className="dot dot--far" />שנתונים רחוקים יותר</span>
        <span><i className="band" />טווח מחיר הוגן</span>
      </div>
      <div className="vchart__plot">
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`הרכב שלך במחיר ${ils(mine.price)} לעומת ${pts.length} רכבים דומים למכירה`}>
          {yTicks.map((t) => (
            <g key={t}>
              <line className="vchart__grid" x1={padL} x2={W - padR} y1={Y(t)} y2={Y(t)} />
              <text className="vchart__axis" x={padL - 8} y={Y(t) + 4} textAnchor="end">{`${Math.round(t / 1000)}K`}</text>
            </g>
          ))}
          {xTicks.map((t, i) => (
            <text key={i} className="vchart__axis" x={X(t)} y={H - 20} textAnchor="middle">{byKm ? `${Math.round(t / 1000)}K` : t}</text>
          ))}
          <text className="vchart__axis-title" x={padL + plotW / 2} y={H - 3} textAnchor="middle">{byKm ? "קילומטראז׳" : "שנת ייצור"}</text>
          <rect className="vchart__band" x={padL} width={plotW} y={Y(high)} height={Math.max(2, Y(low) - Y(high))} />
          {pts.map((p) => (
            <Link key={p.id} href={`/car/${p.id}`} aria-label={`${p.year}, ${ils(p.price)}`}>
              <circle className={`vchart__pt ${p.close ? "is-close" : ""} ${hover?.id === p.id ? "is-hover" : ""}`} cx={X(xv(p))} cy={Y(p.price)} r={p.close ? 6 : 4.5}
                onMouseEnter={() => setHover(p)} onMouseLeave={() => setHover(null)} onFocus={() => setHover(p)} onBlur={() => setHover(null)} />
            </Link>
          ))}
          <g className="vchart__mine">
            <line x1={mx} x2={mx} y1={my + 12} y2={padT + plotH} className="vchart__drop" />
            <circle cx={mx} cy={my} r={16} className="vchart__halo" />
            <circle cx={mx} cy={my} r={9} className="vchart__me" />
            <g transform={`translate(${labelLeft ? mx - 16 : mx + 16}, ${my - 14})`}>
              <rect x={labelLeft ? -136 : 0} y={-16} width={136} height={30} rx={8} className="vchart__tag" />
              <text x={labelLeft ? -68 : 68} y={4} textAnchor="middle" className="vchart__tag-text">הרכב שלך · {ils(mine.price)}</text>
            </g>
          </g>
        </svg>
        {hover && (
          <div className="vchart__tip" style={{ left: `${(X(xv(hover)) / W) * 100}%`, top: `${(Y(hover.price) / H) * 100}%` }}>
            <b className="num">{ils(hover.price)}</b>
            <span>{hover.year}{hover.km ? ` · ${kmFmt(hover.km)}` : ""}{hover.hand ? ` · יד ${hover.hand}` : ""}</span>
          </div>
        )}
      </div>
    </div>
  );
}
