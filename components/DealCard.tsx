"use client";
import Link from "next/link";
import type { ScoredListing } from "@/lib/types";
import { DEAL_HE, FUEL_HE, GEARBOX_HE, SOURCE_HE, ils, kmFmt, makeHe } from "@/lib/i18n";
import { listingImage } from "@/lib/images";
import CarImage from "./CarImage";
import { Heart } from "./Icons";
import { useFavorites } from "./useFavorites";

function ScoreRing({ score, rating }: { score: number; rating: string }) {
  const r = 20, c = 2 * Math.PI * r;
  const color = rating === "great" ? "#12805c" : rating === "good" ? "#36a06b" : rating === "fair" ? "#9aa3ae" : "#e8732f";
  return (
    <div className={`score score--${rating}`} title={`ציון עסקה ${score} מתוך 100`} aria-label={`ציון עסקה ${score} מתוך 100`}>
      <svg viewBox="0 0 46 46" aria-hidden>
        <circle cx="23" cy="23" r={r} fill="none" stroke="#eef0f3" strokeWidth="4" />
        <circle cx="23" cy="23" r={r} fill="none" stroke={color} strokeWidth="4" strokeLinecap="round" strokeDasharray={`${(score / 100) * c} ${c}`} />
      </svg>
      <span className="num">{score}</span>
    </div>
  );
}

export default function DealCard({ s, highlighted = false }: { s: ScoredListing; highlighted?: boolean }) {
  const { favs, toggle } = useFavorites();
  const l = s.listing;
  const saved = favs.has(l.id);
  const savePct = (1 - l.price / s.market.estimate) * 100;
  const name = `${makeHe(l.make)} ${l.model}`;
  const isDemo = !l.imageUrl;
  const mine = l.id.startsWith("mine-");
  const href = mine ? l.sourceUrl ?? "#" : `/car/${l.id}`;
  const external = mine ? { target: "_blank", rel: "noreferrer" } : {};
  return (
    <article className="deal-card" style={highlighted ? { borderColor: "var(--orange)", boxShadow: "0 0 0 3px rgba(244,122,53,.18)" } : undefined}>
      <div className="deal-card__media">
        <Link href={href} {...external} className="deal-card__link" aria-label={`${name} ${l.year}: ${mine ? "למודעה המקורית" : "לפרטי הרכב"}`} tabIndex={-1}>
          <CarImage src={listingImage(l)} alt={`${name} ${l.year}`} />
        </Link>
        <div className="deal-card__tags">
          {s.dealRating === "great" && <span className="tag tag--green">עסקה חמה</span>}
          {highlighted && <span className="tag tag--orange">מומלץ לך</span>}
          {mine && <span className="tag tag--dark">ייבוא · {l.source === "web" && l.sourceHost ? l.sourceHost : SOURCE_HE[l.source]}</span>}
          {!mine && l.hand === 1 && <span className="tag tag--dark">יד ראשונה</span>}
        </div>
        <button className={`fav ${saved ? "on" : ""}`} aria-pressed={saved} aria-label={saved ? "הסרה מהשמורים" : "שמירה"} onClick={() => toggle(l.id)}>
          <Heart />
        </button>
        {isDemo && <span className="photo-note">תמונה להמחשה</span>}
      </div>
      <div className="deal-card__body">
        <div className="deal-card__title">
          <div>
            <h3><Link href={href} {...external} className="deal-card__title-link">{name}</Link></h3>
            <div className="deal-card__meta">{[l.year, l.city, l.id.startsWith("y2-") ? "יד2" : l.id.startsWith("fb-") ? "Marketplace" : l.id.startsWith("fz-") ? "freesbe" : null].filter(Boolean).join(" · ")}</div>
          </div>
          <ScoreRing score={s.dealScore} rating={s.dealRating} />
        </div>
        <div className="specs-row">
          <span className="num">{kmFmt(l.km)}</span>
          {l.hand && <span>יד {l.hand}</span>}
          {l.fuel && <span>{FUEL_HE[l.fuel]}</span>}
          {l.gearbox && <span>{GEARBOX_HE[l.gearbox]}</span>}
        </div>
        <div className="price-block">
          <div>
            <div className="price-block__now num">{ils(l.price)}</div>
            <div className="price-block__mkt">שווי שוק <s className="num">{ils(s.market.estimate)}</s></div>
            {l.previousPrice && <div className="price-drop">ירד מ־<span className="num">{ils(l.previousPrice)}</span></div>}
          </div>
          {savePct >= 1
            ? <span className="save-pill">{Math.round(savePct)}% מתחת לשוק</span>
            : <span className="save-pill save-pill--neutral">{DEAL_HE[s.dealRating]}</span>}
        </div>
        {mine
          ? <a href={l.sourceUrl ?? "#"} target="_blank" rel="noreferrer" className="btn btn--dark btn--block deal-card__cta">למודעה המקורית</a>
          : <Link href={`/car/${l.id}`} className="btn btn--dark btn--block deal-card__cta">לפרטי הרכב</Link>}
      </div>
    </article>
  );
}
