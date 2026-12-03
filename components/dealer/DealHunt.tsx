"use client";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "@/lib/supabaseBrowser";
import { SPEED_HE, type Liquidity } from "@/lib/flip";
import { REGION_HE, ils, kmFmt, makeHe } from "@/lib/i18n";
import type { Region } from "@/lib/types";
import { dealerFetch } from "./useDealer";

interface Item {
  id: string; title: string; make: string; model: string; year: number; km: number; hand?: number; price: number;
  city?: string; region?: Region; imageUrl?: string; sourceHost?: string; sourceUrl?: string; sellerType?: string;
  seenAt: string; previousPrice?: number; estimate: number; comparables: number; confidence?: number; gross: number; pct: number;
  prep: number; net: number; roi: number;
  speed: Liquidity["speed"]; medianDaysListed: number | null;
}

export interface BuyBox {
  maxPrice?: number; minPrice?: number; makes?: string[]; minYear?: number; maxYear?: number; maxKm?: number;
  regions?: Region[]; privateOnly?: boolean; minGapPct?: number; sort?: "roi" | "profit" | "pct" | "new";
}

const DEFAULT: BuyBox = { privateOnly: false, minGapPct: 7, sort: "roi" };
const VISIT_KEY = "automoto:dealer-last-visit";
const YEARS = Array.from({ length: 25 }, (_, i) => new Date().getFullYear() - i);
const n = (v: string) => { const x = parseInt(v.replace(/[^\d]/g, ""), 10); return Number.isFinite(x) && x > 0 ? x : undefined; };

function ago(iso: string): string {
  const m = Math.max(0, (Date.now() - new Date(iso).getTime()) / 60000);
  if (m < 60) return `לפני ${Math.max(1, Math.round(m))} דק׳`;
  if (m < 60 * 24) return `לפני ${Math.round(m / 60)} שע׳`;
  const d = Math.round(m / 1440);
  return d === 1 ? "אתמול" : `לפני ${d} ימים`;
}

export default function DealHunt({ makes }: { makes: string[] }) {
  const [box, setBox] = useState<BuyBox>(DEFAULT);
  const [items, setItems] = useState<Item[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [busy, setBusy] = useState(true);
  const [err, setErr] = useState("");
  const [saved, setSaved] = useState<"" | "saving" | "saved">("");
  const [showFilters, setShowFilters] = useState(false);
  const lastVisit = useRef<number>(0);
  const sortedMakes = useMemo(() => [...makes].sort((a, b) => makeHe(a).localeCompare(makeHe(b), "he")), [makes]);

  const load = useCallback(async (b: BuyBox, p: number) => {
    setBusy(true); setErr("");
    try {
      const res = await dealerFetch("/api/dealer/deals", { ...b, page: p });
      const data = await res.json();
      if (!res.ok) { setErr(data.error ?? "הטעינה נכשלה"); return; }
      setTotal(data.total);
      setItems((prev) => (p === 0 ? data.items : [...prev, ...data.items]));
      setPage(p);
    } catch { setErr("הטעינה נכשלה. נסו שוב."); }
    finally { setBusy(false); }
  }, []);

  // Saved buy box (stored on the account) and the previous visit, for "new" badges.
  useEffect(() => {
    try { lastVisit.current = Number(localStorage.getItem(VISIT_KEY)) || 0; localStorage.setItem(VISIT_KEY, String(Date.now())); } catch {}
    supabase()?.auth.getUser().then(({ data }) => {
      const b = { ...DEFAULT, ...((data.user?.user_metadata?.buy_box as BuyBox | undefined) ?? {}) };
      setBox(b); load(b, 0);
    });
  }, [load]);

  const update = (p: Partial<BuyBox>) => { const b = { ...box, ...p }; setBox(b); setSaved(""); load(b, 0); };
  async function saveBox() {
    setSaved("saving");
    await supabase()?.auth.updateUser({ data: { buy_box: box } });
    setSaved("saved");
  }
  const toggle = <T,>(arr: T[] | undefined, v: T) => (arr?.includes(v) ? arr.filter((x) => x !== v) : [...(arr ?? []), v]);
  const newCount = lastVisit.current ? items.filter((i) => new Date(i.seenAt).getTime() > lastVisit.current).length : 0;

  return (
    <div className="hunt">
      <div className="hunt__bar">
        <div>
          <h1>ציד עסקאות</h1>
          <p className="muted">
            {busy && !items.length ? "מחפשים רכבים מתחת למחיר השוק…" : <><b className="num">{total.toLocaleString("he-IL")}</b> רכבים לפחות {box.minGapPct ?? 7}% מתחת לשווי השוק</>}
            {newCount > 0 && <> · <span className="hunt__new-count">{newCount} חדשים מאז הביקור הקודם</span></>}
          </p>
        </div>
        <div className="hunt__sort">
          <label className="field field--inline"><span>מיון</span>
            <select value={box.sort} onChange={(e) => update({ sort: e.target.value as BuyBox["sort"] })}>
              <option value="roi">הכי משתלם (רווח ביחס להשקעה)</option>
              <option value="profit">רווח נקי גבוה</option>
              <option value="pct">הכי מתחת לשוק (%)</option>
              <option value="new">הכי חדשים</option>
            </select>
          </label>
          <button className="btn btn--ghost btn--sm hunt__filter-btn" onClick={() => setShowFilters(!showFilters)} aria-expanded={showFilters}>סינון</button>
        </div>
      </div>

      <div className="hunt__layout">
        <aside className={`hunt__filters ${showFilters ? "open" : ""}`} aria-label="מה אני מחפש">
          <h2>מה אני קונה</h2>
          <div className="field-pair">
            <label className="field"><span>מחיר מ־</span><input inputMode="numeric" defaultValue={box.minPrice ?? ""} key={`min${box.minPrice}`} onBlur={(e) => update({ minPrice: n(e.target.value) })} placeholder="₪" /></label>
            <label className="field"><span>עד</span><input inputMode="numeric" defaultValue={box.maxPrice ?? ""} key={`max${box.maxPrice}`} onBlur={(e) => update({ maxPrice: n(e.target.value) })} placeholder="₪" /></label>
          </div>
          <div className="field-pair">
            <label className="field"><span>שנה מ־</span>
              <select value={box.minYear ?? ""} onChange={(e) => update({ minYear: n(e.target.value) })}><option value="">הכול</option>{YEARS.map((y) => <option key={y} value={y}>{y}</option>)}</select>
            </label>
            <label className="field"><span>עד</span>
              <select value={box.maxYear ?? ""} onChange={(e) => update({ maxYear: n(e.target.value) })}><option value="">הכול</option>{YEARS.map((y) => <option key={y} value={y}>{y}</option>)}</select>
            </label>
          </div>
          <label className="field"><span>עד ק״מ</span>
            <select value={box.maxKm ?? ""} onChange={(e) => update({ maxKm: n(e.target.value) })}>
              <option value="">הכול</option>{[60000, 100000, 150000, 200000, 250000].map((k) => <option key={k} value={k}>{k.toLocaleString("he-IL")}</option>)}
            </select>
          </label>
          <label className="field"><span>לפחות מתחת לשוק</span>
            <select value={box.minGapPct ?? 7} onChange={(e) => update({ minGapPct: Number(e.target.value) })}>
              {[5, 7, 10, 15, 20].map((p) => <option key={p} value={p}>{p}%</option>)}
            </select>
          </label>
          <label className="field"><span>יצרנים</span>
            <select value="" onChange={(e) => e.target.value && update({ makes: toggle(box.makes, e.target.value) })}>
              <option value="">הוספת יצרן…</option>
              {sortedMakes.filter((m) => !box.makes?.includes(m)).map((m) => <option key={m} value={m}>{makeHe(m)}</option>)}
            </select>
          </label>
          {!!box.makes?.length && (
            <div className="chip-set">{box.makes.map((m) => <button key={m} className="chip on" onClick={() => update({ makes: toggle(box.makes, m) })}>{makeHe(m)} ✕</button>)}</div>
          )}
          <span className="field-label">אזור</span>
          <div className="chip-set">
            {(Object.keys(REGION_HE) as Region[]).map((r) => <button key={r} className={`chip ${box.regions?.includes(r) ? "on" : ""}`} onClick={() => update({ regions: toggle(box.regions, r) })}>{REGION_HE[r]}</button>)}
          </div>
          <label className="check"><input type="checkbox" checked={!!box.privateOnly} onChange={(e) => update({ privateOnly: e.target.checked })} /> רק מוכרים פרטיים</label>
          <button className="btn btn--primary btn--block" onClick={saveBox} disabled={saved === "saving"}>{saved === "saved" ? "✓ נשמר בחשבון" : saved === "saving" ? "שומר…" : "שמירת החיפוש"}</button>
          <p className="muted small">החיפוש נשמר בחשבון ונטען אוטומטית בכל כניסה. רכבים שעלו מאז הביקור הקודם מסומנים "חדש".</p>
        </aside>

        <div className="hunt__list">
          {err && <p className="form-msg form-msg--err" role="alert">{err}</p>}
          {busy && !items.length && Array.from({ length: 4 }, (_, i) => <div key={i} className="skeleton hunt__skel" />)}
          {!busy && !items.length && !err && <p className="muted">אין כרגע רכבים שמתאימים לסינון. נסו להרחיב את טווח המחיר או להוריד את אחוז ההנחה.</p>}
          {items.map((it) => {
            const isNew = lastVisit.current > 0 && new Date(it.seenAt).getTime() > lastVisit.current;
            return (
              <article key={it.id} className="hunt-card">
                <Link href={`/car/${it.id}`} className="hunt-card__img">{it.imageUrl ? <img src={it.imageUrl} alt="" loading="lazy" /> : <span>אין תמונה</span>}</Link>
                <div className="hunt-card__main">
                  <div className="hunt-card__tags">
                    {isNew && <span className="tag tag--new">חדש</span>}
                    <span className="hunt-card__ago">{ago(it.seenAt)}</span>
                    {it.previousPrice && it.previousPrice > it.price && <span className="tag">ירד במחיר</span>}
                    {it.sellerType === "dealer" && <span className="tag">סוחר</span>}
                  </div>
                  <h3><Link href={`/car/${it.id}`}>{makeHe(it.make)} {it.model} {it.year}</Link></h3>
                  <p className="muted">{kmFmt(it.km)}{it.hand ? ` · יד ${it.hand}` : ""}{it.city ? ` · ${it.city}` : ""}</p>
                  <p className={`hunt-card__speed flip__speed--${it.speed}`}>{SPEED_HE[it.speed]}{it.medianDaysListed !== null ? ` · ${it.medianDaysListed} ימים בממוצע` : ""}</p>
                </div>
                <div className="hunt-card__money">
                  <div><span>מבוקש</span><b className="num">{ils(it.price)}</b></div>
                  <div><span>שווי שוק</span><b className="num">{ils(it.estimate)}</b></div>
                  <div className="hunt-card__gross"><span>רווח נקי משוער</span><b className="num">{ils(it.net)}</b><em>{it.roi}% על ההשקעה · {it.pct}% מתחת לשוק</em></div>
                </div>
                <div className="hunt-card__actions">
                  <Link href={`/dealer/calculator?id=${encodeURIComponent(it.id)}`} className="btn btn--primary btn--sm">חישוב עסקה</Link>
                  {it.sourceUrl && <a href={it.sourceUrl} target="_blank" rel="noreferrer" className="btn btn--ghost btn--sm">למודעה</a>}
                </div>
              </article>
            );
          })}
          {items.length < total && (
            <button className="btn btn--ghost btn--block" onClick={() => load(box, page + 1)} disabled={busy}>{busy ? "טוען…" : "עוד רכבים"}</button>
          )}
          <p className="muted small">רווח נקי משוער = מחיר מכירה צפוי (3% מתחת לשווי השוק) פחות המחיר המבוקש ופחות עלות הכנה משוערת (טסט, טיפול, ניקוי, העברה ופרסום, ועוד בלמים וצמיגים לרכב עם הרבה ק״מ). המיון "הכי משתלם" מדרג לפי הרווח ביחס לכסף שמושקע ברכב, ומוריד בדירוג רכבים ששווי השוק שלהם פחות ודאי או שנמכרים לאט. חשבו כל עסקה במחשבון, ובדקו את הרכב לפני קנייה: מחיר נמוך מאוד יכול להעיד על תקלה או תאונה.</p>
        </div>
      </div>
    </div>
  );
}
