"use client";
import type { ScoredListing } from "@/lib/types";
import { DEAL_LABEL, SOURCE_LABEL, ils, km } from "./format";

export default function ListingCard({ s, highlighted, onAsk }: { s: ScoredListing; highlighted?: boolean; onAsk: (s: ScoredListing) => void }) {
  const l = s.listing;
  const diff = s.market.estimate - l.price;
  return (
    <article className={`card ${highlighted ? "card--hl" : ""}`}>
      <header className="card__head">
        <div>
          <h3>{l.title}</h3>
          <p className="muted">
            {[l.city, l.hand ? `Hand ${l.hand}` : null, l.sellerType].filter(Boolean).join(" · ")}
          </p>
        </div>
        <span className={`deal deal--${s.dealRating}`}>{DEAL_LABEL[s.dealRating]}</span>
      </header>
      <div className="card__price">
        <strong>{ils(l.price)}</strong>
        <span className={diff >= 0 ? "pos" : "neg"}>
          {diff >= 0 ? "▼" : "▲"} {ils(Math.abs(diff))} vs market {ils(s.market.estimate)}
        </span>
      </div>
      <ul className="specs">
        <li>{km(l.km)}</li>
        {l.fuel && <li>{l.fuel.replace("_", "-")}</li>}
        {l.gearbox && <li>{l.gearbox}</li>}
        {l.bodyType && <li>{l.bodyType}</li>}
      </ul>
      {s.reasons.length > 0 && (
        <ul className="reasons">
          {s.reasons.slice(0, 3).map((r) => <li key={r}>✓ {r}</li>)}
          {s.warnings.slice(0, 2).map((w) => <li key={w} className="warn">! {w}</li>)}
        </ul>
      )}
      <footer className="card__foot">
        <span className="src">{l.id.startsWith("demo-") ? `Demo · ${SOURCE_LABEL[l.source]}` : SOURCE_LABEL[l.source]}</span>
        <span className="match" title="How well it fits your preferences">Match {s.matchScore}</span>
        <div className="card__actions">
          {l.sourceUrl && <a href={l.sourceUrl} target="_blank" rel="noreferrer">Open</a>}
          <button onClick={() => onAsk(s)}>Ask bot</button>
        </div>
      </footer>
    </article>
  );
}
