"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { ScoredListing } from "@/lib/types";
import DealCard from "./DealCard";
import { ArrowLeft } from "./Icons";
import { readPersonal, usePersonal } from "./usePersonal";

/** Homepage section with the user's own imported cars, best deals first. */
export default function PersonalDeals() {
  const { items } = usePersonal();
  const [scored, setScored] = useState<ScoredListing[]>([]);
  useEffect(() => {
    if (!items.length) { setScored([]); return; }
    fetch("/api/listings", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ preferences: {}, limit: 100, personal: readPersonal() }) })
      .then((r) => r.json())
      .then((d: { results: ScoredListing[] }) => setScored(d.results.filter((s) => s.listing.id.startsWith("mine-")).sort((a, b) => b.dealScore - a.dealScore).slice(0, 4)))
      .catch(() => setScored([]));
  }, [items]);
  if (!scored.length) return null;
  return (
    <section className="section" style={{ paddingBottom: 0 }} aria-labelledby="mine-h">
      <div className="container">
        <div className="section__head">
          <div>
            <span className="kicker">מודעות אמיתיות שייבאתם</span>
            <h2 id="mine-h">הרכבים שלך</h2>
            <p className="section__lead">{items.length} רכבים מהאתרים והקבוצות שלך, מדורגים לפי הפער משווי השוק.</p>
          </div>
          <Link href="/sell#import" className="link-arrow">לכל הרכבים שייבאתם <ArrowLeft /></Link>
        </div>
        <div className="deals-grid">{scored.map((s) => <DealCard key={s.listing.id} s={s} />)}</div>
      </div>
    </section>
  );
}
