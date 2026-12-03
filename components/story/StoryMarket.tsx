import Link from "next/link";
import CarImage from "@/components/CarImage";
import type { FinaleData } from "@/lib/storyFinale";
import { ils, kmFmt, makeHe } from "@/lib/i18n";

/**
 * Right half of the story's closing scene: the market page's "asking vs market" comparison as thin
 * horizontal bars, then the six best deals on the platform right now (the deal hunt's ranking), the last
 * row cut by the screen edge and fading out. Everything starts hidden; CarStory's timeline reveals it.
 */
export default function StoryMarket({ data }: { data: FinaleData }) {
  const { chart, deals } = data;
  if (!chart.length && !deals.length) return null;
  const max = Math.max(1, ...chart.map((d) => Math.max(d.avgAsking, d.avgMarket)));
  const pct = (v: number) => `${(v / max) * 100}%`;
  return (
    <div className="st-mkt" aria-label="השוק עכשיו ב־AutoMoto">
      {!!chart.length && (
        <figure className="st-mkt__chart">
          <figcaption>
            <strong>מחיר מבוקש מול שווי שוק</strong>
            <span className="st-mkt__legend" aria-hidden><span><i className="ask" />מחיר מבוקש</span><span><i className="mkt" />שווי שוק</span></span>
          </figcaption>
          <ul>
            {chart.map((d) => (
              <li key={d.make} title={`${makeHe(d.make)}: מחיר מבוקש ממוצע ${ils(d.avgAsking)}, שווי שוק ממוצע ${ils(d.avgMarket)}`}>
                <span className="st-mkt__make">{makeHe(d.make)}</span>
                <span className="st-mkt__bars">
                  <i className="st-mkt__bar ask" style={{ width: pct(d.avgAsking) }} />
                  <i className="st-mkt__bar mkt" style={{ width: pct(d.avgMarket) }} />
                </span>
              </li>
            ))}
          </ul>
        </figure>
      )}
      {!!deals.length && (
        <div className="st-mkt__grid">
          {deals.map((d, i) => (
            <Link key={d.id} href={`/car/${d.id}`} className={`st-mkt__card${i >= 4 ? " st-mkt__card--fog" : ""}`} tabIndex={i >= 4 ? -1 : undefined}>
              <span className="st-mkt__img">{d.image && <CarImage src={d.image} alt={`${makeHe(d.make)} ${d.model} ${d.year}`} eager />}</span>
              <span className="st-mkt__info">
                <strong>{makeHe(d.make)} {d.model}</strong>
                <span className="st-mkt__meta">{d.year}{d.km > 500 ? ` · ${kmFmt(d.km)}` : ""}</span>
                <span className="st-mkt__price"><b className="num">{ils(d.price)}</b><em>הזדמנות עסקית · {d.pct}% מתחת לשוק</em></span>
              </span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
