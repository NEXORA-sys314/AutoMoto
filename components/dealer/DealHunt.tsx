"use client";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "@/lib/supabaseBrowser";
import { SPEED_HE, type Liquidity } from "@/lib/flip";
import { REGION_HE, ils, kmFmt, makeHe } from "@/lib/i18n";
import { canonKey } from "@/lib/carNames";
import type { Region } from "@/lib/types";
import { dealerFetch } from "./useDealer";

interface Item {
  id: string; title: string; make: string; model: string; year: number; km: number; hand?: number; price: number;
  city?: string; region?: Region; imageUrl?: string; sourceHost?: string; sourceUrl?: string; sellerType?: string;
  seenAt: string; previousPrice?: number; estimate: number; comparables: number; confidence?: number; gross: number; pct: number;
  prep: number; net: number; roi: number;
  speed: Liquidity["speed"]; medianDaysListed: number | null; suspicious?: boolean; floor?: number;
  /** A sample listing of the demo account: it has no public car page, so links go to the calculator. */
  sample?: boolean;
}
interface Summary { count: number; avgBuy: number; avgSale: number; avgPrep: number; avgNet: number; avgRoi: number }

export interface BuyBox {
  maxPrice?: number; minPrice?: number; makes?: string[]; models?: string[]; minYear?: number; maxYear?: number; maxKm?: number;
  regions?: Region[]; privateOnly?: boolean; minGapPct?: number; sort?: "roi" | "profit" | "pct" | "new";
}

const DEFAULT: BuyBox = { privateOnly: false, minGapPct: 7, sort: "roi" };
const VISIT_KEY = "automoto:dealer-last-visit";
const VIEW_KEY = "automoto:hunt-view";
const YEARS = Array.from({ length: 25 }, (_, i) => new Date().getFullYear() - i);
const n = (v: string) => { const x = parseInt(v.replace(/[^\d]/g, ""), 10); return Number.isFinite(x) && x > 0 ? x : undefined; };

function ago(iso: string): string {
  const m = Math.max(0, (Date.now() - new Date(iso).getTime()) / 60000);
  if (m < 60) return `לפני ${Math.max(1, Math.round(m))} דק׳`;
  if (m < 60 * 24) return `לפני ${Math.round(m / 60)} שע׳`;
  const d = Math.round(m / 1440);
  return d === 1 ? "אתמול" : `לפני ${d} ימים`;
}

/**
 * `compact` (the demo account for now): the listings lead. Filters and the assistant start folded behind one
 * button at every screen width, and sorting is a small dropdown.
 */
export default function DealHunt({ index, compact = false }: { index: Record<string, string[]>; compact?: boolean }) {
  const [box, setBox] = useState<BuyBox>(DEFAULT);
  const [items, setItems] = useState<Item[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [busy, setBusy] = useState(true);
  const [err, setErr] = useState("");
  const [saved, setSaved] = useState<"" | "saving" | "saved">("");
  const [showFilters, setShowFilters] = useState(false);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [view, setView] = useState<"rows" | "cards">("rows");
  const [mode, setMode] = useState<"manual" | "ai">("manual");
  const [ask, setAsk] = useState("");
  const [asking, setAsking] = useState(false);
  const [askMsg, setAskMsg] = useState("");
  const lastVisit = useRef<number>(0);
  const sortedMakes = useMemo(() => Object.keys(index).sort((a, b) => makeHe(a).localeCompare(makeHe(b), "he")), [index]);
  // canonKey → display name, for the models of the picked makes.
  const modelNames = useMemo(() => {
    const out = new Map<string, { make: string; name: string }>();
    for (const make of Object.keys(index)) for (const model of index[make]) out.set(canonKey({ make, model }), { make, name: model });
    return out;
  }, [index]);
  const modelChoices = useMemo(() => {
    const picked = box.makes ?? [];
    return [...modelNames.entries()].filter(([, v]) => picked.includes(v.make)).filter(([k]) => !box.models?.includes(k));
  }, [modelNames, box.makes, box.models]);

  const load = useCallback(async (b: BuyBox, p: number) => {
    setBusy(true); setErr("");
    try {
      const res = await dealerFetch("/api/dealer/deals", { ...b, page: p });
      const data = await res.json();
      if (!res.ok) { setErr(data.error ?? "הטעינה נכשלה"); return; }
      setTotal(data.total);
      if (p === 0) setSummary(data.summary ?? null);
      setItems((prev) => (p === 0 ? data.items : [...prev, ...data.items]));
      setPage(p);
    } catch { setErr("הטעינה נכשלה. נסו שוב."); }
    finally { setBusy(false); }
  }, []);

  // Saved buy box (stored on the account) and the previous visit, for "new" badges.
  useEffect(() => {
    try {
      lastVisit.current = Number(localStorage.getItem(VISIT_KEY)) || 0; localStorage.setItem(VISIT_KEY, String(Date.now()));
      if (localStorage.getItem(VIEW_KEY) === "cards") setView("cards");
    } catch {}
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
  const pickView = (v: "rows" | "cards") => { setView(v); try { localStorage.setItem(VIEW_KEY, v); } catch {} };
  // Removing a make also drops its models.
  const toggleMake = (m: string) => {
    const makes = toggle(box.makes, m);
    update({ makes, models: box.models?.filter((k) => makes.includes(modelNames.get(k)?.make ?? "")) });
  };
  async function runAsk(e: React.FormEvent) {
    e.preventDefault();
    if (ask.trim().length < 2) return;
    setAsking(true); setAskMsg("");
    try {
      const res = await dealerFetch("/api/dealer/parse", { text: ask });
      const data = await res.json();
      if (!res.ok) { setAskMsg(data.error ?? "לא הצלחנו להבין. נסו לנסח אחרת."); return; }
      const b: BuyBox = { ...DEFAULT, sort: box.sort, ...data.box };
      setBox(b); setSaved(""); load(b, 0);
      setAskMsg(Object.keys(data.box).length ? "הסינון עודכן לפי הבקשה. אפשר לדייק כאן או בסינון הידני." : "לא זיהינו דרישות ספציפיות, מוצגים כל הרכבים.");
    } catch { setAskMsg("לא הצלחנו להבין. נסו שוב."); }
    finally { setAsking(false); }
  }
  const toggle = <T,>(arr: T[] | undefined, v: T) => (arr?.includes(v) ? arr.filter((x) => x !== v) : [...(arr ?? []), v]);
  // Filters in use, shown on the folded filter button.
  const activeCount = [box.minPrice, box.maxPrice, box.minYear, box.maxYear, box.maxKm, box.makes?.length, box.regions?.length, box.privateOnly].filter(Boolean).length;
  const newCount = lastVisit.current ? items.filter((i) => new Date(i.seenAt).getTime() > lastVisit.current).length : 0;

  return (
    <div className={`hunt ${compact ? "hunt--compact" : ""}`}>
      <div className="hunt__bar">
        <div>
          <h1>ציד עסקאות</h1>
          <p className="muted" aria-live="polite">
            {busy && !items.length ? "מחפשים רכבים מתחת למחיר השוק…" : <><b className="num">{total.toLocaleString("he-IL")}</b> רכבים לפחות {box.minGapPct ?? 7}% מתחת לשווי השוק</>}
            {newCount > 0 && <> · <span className="hunt__new-count">{newCount} חדשים מאז הביקור הקודם</span></>}
          </p>
        </div>
        <div className="hunt__sort">
          <label className="field field--inline"><span className={compact ? "sr-only" : undefined}>מיון</span>
            <select value={box.sort} onChange={(e) => update({ sort: e.target.value as BuyBox["sort"] })}>
              <option value="roi">{compact ? "הכי משתלם" : "הכי משתלם (רווח ביחס להשקעה)"}</option>
              <option value="profit">רווח נקי גבוה</option>
              <option value="pct">הכי מתחת לשוק (%)</option>
              <option value="new">הכי חדשים</option>
            </select>
          </label>
          <div className="seg" role="group" aria-label="תצוגה">
            <button className={view === "rows" ? "on" : ""} aria-pressed={view === "rows"} onClick={() => pickView("rows")} title="שורות"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 5h14M3 10h14M3 15h14" /></svg><span>שורות</span></button>
            <button className={view === "cards" ? "on" : ""} aria-pressed={view === "cards"} onClick={() => pickView("cards")} title="כרטיסים"><svg viewBox="0 0 20 20" aria-hidden="true"><rect x="3" y="3" width="6" height="6" rx="1" /><rect x="11" y="3" width="6" height="6" rx="1" /><rect x="3" y="11" width="6" height="6" rx="1" /><rect x="11" y="11" width="6" height="6" rx="1" /></svg><span>כרטיסים</span></button>
          </div>
          <button className="btn btn--ghost btn--sm hunt__filter-btn" onClick={() => setShowFilters(!showFilters)} aria-expanded={showFilters}>
            {compact ? <><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 5h14M6 10h8M8.5 15h3" /></svg>סינון / עוזר AI{activeCount > 0 && <span className="hunt__filter-n">{activeCount}</span>}</> : "סינון"}
          </button>
        </div>
      </div>

      <div className={`hunt__layout ${compact && !showFilters ? "hunt__layout--folded" : ""}`}>
        <aside className={`hunt__filters ${showFilters ? "open" : ""}`} aria-label="מה אני מחפש">
          <div className="hunt__mode" role="tablist" aria-label="אופן הסינון">
            <button role="tab" aria-selected={mode === "manual"} className={mode === "manual" ? "on" : ""} onClick={() => setMode("manual")}>סינון</button>
            <button role="tab" aria-selected={mode === "ai"} className={mode === "ai" ? "on" : ""} onClick={() => setMode("ai")}>✦ עוזר אישי</button>
          </div>
          {mode === "ai" ? (
            <form className="hunt__ask" onSubmit={runAsk}>
              <label className="field"><span>מה אתם מחפשים?</span>
                <textarea rows={5} value={ask} onChange={(e) => setAsk(e.target.value)} maxLength={600}
                  placeholder={"למשל: פיקנטו או i10 עד 40 אלף, 2019 ומעלה, עד 120 אלף ק״מ, במרכז, רק פרטיים"}
                  onKeyDown={(e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) runAsk(e); }} />
              </label>
              <button className="btn btn--primary btn--block" disabled={asking || ask.trim().length < 2}>{asking ? "מסננים…" : "סננו לי"}</button>
              {askMsg && <p className="muted small" role="status">{askMsg}</p>}
              <BoxSummary box={box} modelNames={modelNames} />
              <p className="muted small">העוזר ממלא את הסינון בשבילכם. אפשר לעבור ל"סינון" כדי לראות ולשנות כל שדה.</p>
            </form>
          ) : (<>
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
            <select value="" onChange={(e) => e.target.value && toggleMake(e.target.value)}>
              <option value="">הוספת יצרן…</option>
              {sortedMakes.filter((m) => !box.makes?.includes(m)).map((m) => <option key={m} value={m}>{makeHe(m)}</option>)}
            </select>
          </label>
          {!!box.makes?.length && (
            <div className="chip-set">{box.makes.map((m) => <button key={m} className="chip on" onClick={() => toggleMake(m)} aria-label={`הסרת ${makeHe(m)}`}>{makeHe(m)} <span aria-hidden="true">✕</span></button>)}</div>
          )}
          {!!box.makes?.length && (
            <label className="field"><span>דגמים <em className="muted small">(ריק = כל הדגמים)</em></span>
              <select value="" onChange={(e) => e.target.value && update({ models: toggle(box.models, e.target.value) })}>
                <option value="">הוספת דגם…</option>
                {modelChoices.map(([k, v]) => <option key={k} value={k}>{box.makes!.length > 1 ? `${makeHe(v.make)} ` : ""}{v.name}</option>)}
              </select>
            </label>
          )}
          {!!box.models?.length && (
            <div className="chip-set">{box.models.map((k) => { const v = modelNames.get(k); return <button key={k} className="chip on" onClick={() => update({ models: toggle(box.models, k) })} aria-label={`הסרת ${v ? v.name : k}`}>{v ? `${makeHe(v.make)} ${v.name}` : k} <span aria-hidden="true">✕</span></button>; })}</div>
          )}
          <span className="field-label">אזור</span>
          <div className="chip-set">
            {(Object.keys(REGION_HE) as Region[]).map((r) => <button key={r} className={`chip ${box.regions?.includes(r) ? "on" : ""}`} onClick={() => update({ regions: toggle(box.regions, r) })}>{REGION_HE[r]}</button>)}
          </div>
          <label className="check"><input type="checkbox" checked={!!box.privateOnly} onChange={(e) => update({ privateOnly: e.target.checked })} /> רק מוכרים פרטיים</label>
          <button className="btn btn--primary btn--block" onClick={saveBox} disabled={saved === "saving"}>{saved === "saved" ? "✓ נשמר בחשבון" : saved === "saving" ? "שומר…" : "שמירת החיפוש"}</button>
          <p className="muted small">החיפוש נשמר בחשבון ונטען אוטומטית בכל כניסה. רכבים שעלו מאז הביקור הקודם מסומנים "חדש".</p>
          </>)}
        </aside>

        <div className="hunt__main">
          {summary && !!box.models?.length && (
            <section className="hunt-sum" aria-label="ממוצעים לדגמים שנבחרו">
              <h2>{box.models.map((k) => { const v = modelNames.get(k); return v ? `${makeHe(v.make)} ${v.name}` : k; }).join(" · ")} <span className="muted">· ממוצע ל־{summary.count} עסקאות שמתאימות לסינון</span></h2>
              <dl>
                <div><dt>קנייה</dt><dd className="num">{ils(summary.avgBuy)}</dd></div>
                <div><dt>מכירה צפויה</dt><dd className="num">{ils(summary.avgSale)}</dd></div>
                <div><dt>הכנה ותיקונים</dt><dd className="num">{ils(summary.avgPrep)}</dd></div>
                <div className="hunt-sum__net"><dt>רווח נקי</dt><dd className="num">{ils(summary.avgNet)}</dd><em>{summary.avgRoi}% על ההשקעה</em></div>
              </dl>
            </section>
          )}
        <div className={`hunt__list hunt__list--${view}`}>
          {err && <p className="form-msg form-msg--err" role="alert">{err}</p>}
          {busy && !items.length && Array.from({ length: 4 }, (_, i) => <div key={i} className="skeleton hunt__skel" />)}
          {!busy && !items.length && !err && <p className="muted">אין כרגע רכבים שמתאימים לסינון. נסו להרחיב את טווח המחיר או להוריד את אחוז ההנחה.</p>}
          {items.map((it) => {
            const isNew = lastVisit.current > 0 && new Date(it.seenAt).getTime() > lastVisit.current;
            const carHref = it.sample ? `/dealer/calculator?id=${encodeURIComponent(it.id)}` : `/car/${it.id}`;
            return (
              <article key={it.id} className="hunt-card">
                <Link href={carHref} className="hunt-card__img">{it.imageUrl ? <img src={it.imageUrl} alt="" loading="lazy" decoding="async" width={96} height={72} /> : <span>אין תמונה</span>}</Link>
                <div className="hunt-card__main">
                  <div className="hunt-card__tags">
                    {isNew && <span className="tag tag--new">חדש</span>}
                    <span className="hunt-card__ago">{ago(it.seenAt)}</span>
                    {it.previousPrice && it.previousPrice > it.price && <span className="tag">ירד במחיר</span>}
                    {it.sellerType === "dealer" && <span className="tag">סוחר</span>}
                    {it.suspicious && <span className="tag tag--warn" title={it.floor ? `נמוך מהמחיר הסביר הנמוך בשוק (${ils(it.floor)})` : undefined}>מחיר חשוד – לבדוק לפני קנייה</span>}
                  </div>
                  <h3><Link href={carHref}>{makeHe(it.make)} {it.model} {it.year}</Link></h3>
                  <p className="muted">{kmFmt(it.km)}{it.hand ? ` · יד ${it.hand}` : ""}{it.city ? ` · ${it.city}` : ""}</p>
                  <p className={`hunt-card__speed flip__speed--${it.speed}`}>{SPEED_HE[it.speed]}{it.medianDaysListed !== null ? ` · ${it.medianDaysListed} ימים בממוצע` : ""}</p>
                </div>
                <div className="hunt-card__money">
                  <div><span>מבוקש</span><b className="num">{ils(it.price)}</b></div>
                  <div><span>שווי שוק</span><b className="num">{ils(it.estimate)}</b></div>
                  <div className="hunt-card__gross"><span>רווח נקי משוער</span><b className="num">{ils(it.net)}</b><em><span>{it.roi}% על ההשקעה</span> <span>{it.pct}% מתחת לשוק</span></em></div>
                </div>
                <div className="hunt-card__actions">
                  <Link href={`/dealer/calculator?id=${encodeURIComponent(it.id)}`} className="btn btn--primary btn--sm">חישוב עסקה</Link>
                  {it.sourceUrl && <a href={it.sourceUrl} target="_blank" rel="noreferrer" className="btn btn--ghost btn--sm">למודעה</a>}
                </div>
              </article>
            );
          })}
        </div>
          {items.length < total && (
            <button className="btn btn--ghost btn--block" onClick={() => load(box, page + 1)} disabled={busy}>{busy ? "טוען…" : "עוד רכבים"}</button>
          )}
          <p className="muted small">רווח נקי משוער = מחיר מכירה צפוי (3% מתחת לשווי השוק) פחות המחיר המבוקש ופחות עלות הכנה משוערת (טסט, טיפול, ניקוי, העברה ופרסום, ועוד בלמים וצמיגים לרכב עם הרבה ק״מ). המיון "הכי משתלם" מדרג לפי הרווח ביחס לכסף שמושקע ברכב, ומוריד בדירוג רכבים ששווי השוק שלהם פחות ודאי או שנמכרים לאט. חשבו כל עסקה במחשבון, ובדקו את הרכב לפני קנייה: רכב שמסומן "מחיר חשוד" מוצע מתחת למחיר הנמוך הסביר בשוק, וזה יכול להעיד על תקלה, תאונה או מודעה לא אמינה.</p>
        </div>
      </div>
    </div>
  );
}

/** The current filters in words, under the assistant, so the dealer sees what it understood. */
function BoxSummary({ box, modelNames }: { box: BuyBox; modelNames: Map<string, { make: string; name: string }> }) {
  const parts: string[] = [];
  const cars = box.models?.length
    ? box.models.map((k) => { const v = modelNames.get(k); return v ? `${makeHe(v.make)} ${v.name}` : k; })
    : box.makes?.map(makeHe) ?? [];
  if (cars.length) parts.push(cars.join(", "));
  if (box.minPrice || box.maxPrice) parts.push(box.minPrice && box.maxPrice ? `${ils(box.minPrice)}–${ils(box.maxPrice)}` : box.maxPrice ? `עד ${ils(box.maxPrice)}` : `מ־${ils(box.minPrice!)}`);
  if (box.minYear || box.maxYear) parts.push(box.minYear && box.maxYear ? `${box.minYear}–${box.maxYear}` : box.minYear ? `${box.minYear} ומעלה` : `עד ${box.maxYear}`);
  if (box.maxKm) parts.push(`עד ${kmFmt(box.maxKm)}`);
  if (box.regions?.length) parts.push(box.regions.map((r) => REGION_HE[r]).join(", "));
  if (box.privateOnly) parts.push("רק פרטיים");
  if (box.minGapPct) parts.push(`לפחות ${box.minGapPct}% מתחת לשוק`);
  if (!parts.length) return null;
  return <div className="hunt__understood"><span className="field-label">מה הבנו</span><div className="chip-set">{parts.map((p) => <span key={p} className="chip on">{p}</span>)}</div></div>;
}
