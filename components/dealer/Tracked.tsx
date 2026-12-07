"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabaseBrowser";
import { logAction } from "@/lib/actions";
import { seedDemo } from "@/lib/demoSeed";
import { carTitle, type DealerCar } from "@/lib/dealerTypes";
import { SPEED_HE } from "@/lib/flip";
import { ils, kmFmt, makeHe } from "@/lib/i18n";
import { dealerFetch, type Dealer } from "./useDealer";
import { trackDeal, type TrackableDeal } from "./track";

const since = (iso?: string) => {
  if (!iso) return "";
  const d = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
  return d <= 0 ? "היום" : d === 1 ? "אתמול" : `לפני ${d} ימים`;
};

/**
 * Deals under consideration: car files opened from the deal hunt ("+ למעקב"), each keeping the ad and the
 * figures from when it was tracked. From here a deal is calculated, bought (it moves to the inventory
 * with the same file) or dropped.
 */
export default function Tracked({ dealer }: { dealer: Dealer }) {
  const sb = supabase();
  const [cars, setCars] = useState<DealerCar[] | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState("");

  const load = useCallback(async () => {
    if (!sb) return;
    if (dealer.is_demo) await seedDemo(sb);
    const { data, error } = await sb.from("automoto_dealer_cars").select("*").eq("status", "tracking").order("created_at", { ascending: false });
    if (error) return setErr("הטעינה נכשלה");
    setCars((data ?? []) as DealerCar[]);
  }, [sb, dealer.is_demo]);
  useEffect(() => { load(); }, [load]);

  async function bought(c: DealerCar) {
    setBusy(c.id);
    const price = c.source?.price ?? null;
    const { error } = await sb!.from("automoto_dealer_cars")
      .update({ status: "bought", bought_price: c.bought_price ?? price, bought_at: new Date().toISOString().slice(0, 10), updated_at: new Date().toISOString() })
      .eq("id", c.id);
    setBusy("");
    if (error) return setErr("העדכון נכשל");
    await logAction(sb, "deal.buy", { type: "car", id: c.id }, { price });
    window.location.href = `/dealer/inventory?car=${c.id}`;
  }
  async function drop(c: DealerCar) {
    setBusy(c.id);
    const { error } = await sb!.from("automoto_dealer_cars").delete().eq("id", c.id).eq("status", "tracking");
    setBusy("");
    if (error) return setErr("ההסרה נכשלה");
    await logAction(sb, "deal.untrack", { type: "car", id: c.id }, { listing: c.listing_id });
    setCars((cs) => cs?.filter((x) => x.id !== c.id) ?? cs);
  }
  // Demo account: track a few of the best deals in the feed, so the screen can be shown at work.
  async function addSamples() {
    setBusy("samples");
    const res = await dealerFetch("/api/dealer/deals", { sort: "roi" });
    const items = res.ok ? ((await res.json()).items as TrackableDeal[]) : [];
    for (const it of items.slice(0, 4)) await trackDeal(it);
    setBusy("");
    load();
  }

  if (!cars) return <div className="skeleton" style={{ height: 240 }} />;

  return (
    <div className="trk">
      <div className="hunt__bar"><div>
        <h1>עסקאות במעקב</h1>
        <p className="muted">רכבים שסימנתם בציד העסקאות. כל רכב שומר את המודעה ואת החישוב מהרגע שסימנתם אותו. כשקונים, הוא עובר למלאי עם כל המידע.</p>
      </div><Link href="/dealer/add" className="btn btn--primary btn--sm">+ עסקה ידנית</Link></div>
      {err && <p className="form-msg form-msg--err" role="alert">{err}</p>}

      {cars.length === 0 && (
        <div className="inv-empty">
          <h2>עוד אין עסקאות במעקב</h2>
          <p className="muted">בציד העסקאות לוחצים "+ למעקב" על רכב שמעניין אתכם, והוא נשמר כאן עם המחיר, שווי השוק והרווח הצפוי.</p>
          <div className="inv-empty__ctas">
            <Link href="/dealer" className="btn btn--primary">לציד העסקאות</Link>
            {dealer.is_demo && <button className="btn btn--ghost" onClick={addSamples} disabled={busy === "samples"}>{busy === "samples" ? "מוסיף…" : "הוספת 4 עסקאות לדוגמה"}</button>}
          </div>
        </div>
      )}

      <div className="trk__list">
        {cars.map((c) => {
          const s = c.source;
          return (
            <article key={c.id} className="hunt-card trk__card">
              <span className="hunt-card__img">{c.photos[0] ? <img src={c.photos[0]} alt="" loading="lazy" decoding="async" width={96} height={72} /> : <span>אין תמונה</span>}</span>
              <div className="hunt-card__main">
                <div className="hunt-card__tags">
                  <span className="hunt-card__ago">במעקב {since(s?.trackedAt ?? c.created_at)}</span>
                  {s?.sample && <span className="tag">מודעה לדוגמה</span>}
                  {s?.suspicious && <span className="tag tag--warn">מחיר חשוד – לבדוק לפני קנייה</span>}
                </div>
                <h3>{carTitle(c, makeHe)}</h3>
                <p className="muted">{c.km ? kmFmt(c.km) : "ק״מ לא ידוע"}{c.hand ? ` · יד ${c.hand}` : ""}{c.city ? ` · ${c.city}` : ""}</p>
                {s?.speed && <p className={`hunt-card__speed flip__speed--${s.speed}`}>{SPEED_HE[s.speed as keyof typeof SPEED_HE] ?? ""}{s.medianDaysListed ? ` · ${s.medianDaysListed} ימים בממוצע` : ""}</p>}
              </div>
              <div className="hunt-card__money">
                <div><span>מבוקש</span><b className="num">{s ? ils(s.price) : "—"}</b></div>
                <div><span>שווי שוק</span><b className="num">{s?.estimate ? ils(s.estimate) : "—"}</b></div>
                <div className="hunt-card__gross"><span>רווח נקי משוער</span><b className="num">{s?.net ? ils(s.net) : "—"}</b>{s?.roi ? <em><span>{s.roi}% על ההשקעה</span></em> : null}</div>
              </div>
              <div className="hunt-card__actions">
                {c.listing_id && <Link href={`/dealer/calculator?id=${encodeURIComponent(c.listing_id)}`} className="btn btn--primary btn--sm">חישוב עסקה</Link>}
                {s?.url && <a href={s.url} target="_blank" rel="noreferrer" className="btn btn--ghost btn--sm">למודעה</a>}
                <Link href={`/dealer/inspect?car=${c.id}`} className="btn btn--ghost btn--sm">בדיקה ותיקונים</Link>
                <button className="btn btn--ghost btn--sm" onClick={() => bought(c)} disabled={busy === c.id}>קניתי</button>
                <button className="btn btn--ghost btn--sm trk__drop" onClick={() => drop(c)} disabled={busy === c.id}>הסרה</button>
              </div>
            </article>
          );
        })}
      </div>
      <p className="muted small">הנתונים בכל כרטיס הם מהרגע שסימנתם את הרכב. לחישוב מעודכן עם עלויות ההכנה שלכם, פתחו את מחשבון העסקה.</p>
    </div>
  );
}
