"use client";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "@/lib/supabaseBrowser";
import { SPEED_HE, type Liquidity } from "@/lib/flip";
import { REGION_HE, ils, kmFmt, makeHe } from "@/lib/i18n";
import { canonKey } from "@/lib/carNames";
import type { Region } from "@/lib/types";
import { dealerFetch } from "./useDealer";
import { loadBusiness, saveBusiness } from "./businessClient";
import { logAction } from "@/lib/actions";
import { trackDeal, trackedIds } from "./track";
import SellIndex from "./SellIndex";
import type { SellInput } from "@/lib/sellability";

interface Item {
  id: string; title: string; make: string; model: string; year: number; km: number; hand?: number; price: number;
  city?: string; region?: Region; imageUrl?: string; sourceHost?: string; sourceUrl?: string; sellerType?: string;
  seenAt: string; previousPrice?: number; estimate: number; comparables: number; confidence?: number; gross: number; pct: number;
  prep: number; net: number; roi: number;
  speed: Liquidity["speed"]; medianDaysListed: number | null; suspicious?: boolean; floor?: number;
  /** A sample listing of the demo account: it has no public car page, so links go to the calculator. */
  sample?: boolean;
  sell: number; sellIn: SellInput; drop?: { from: number; pct: number }; republished?: { prevPrice: number; gapDays: number };
}
interface Summary { count: number; avgBuy: number; avgSale: number; avgPrep: number; avgNet: number; avgRoi: number }

export interface BuyBox {
  maxPrice?: number; minPrice?: number; makes?: string[]; models?: string[]; minYear?: number; maxYear?: number; maxKm?: number;
  regions?: Region[]; privateOnly?: boolean; minGapPct?: number; sort?: "roi" | "profit" | "pct" | "new" | "sell";
  /** Lowest sellability index to show (0–100). */
  minSell?: number;
  /** One-off filters from the market overview's links; never saved to the profile. */
  dropOnly?: boolean; newDays?: number;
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
 * `compact`: the listings lead. Filters and the assistant start folded behind one
 * button at every screen width, and sorting is a small dropdown.
 */
export default function DealHunt({ index, compact = false, demo = false, preset }: { index: Record<string, string[]>; compact?: boolean; demo?: boolean; preset?: Partial<BuyBox> & { mine?: boolean } }) {
  const [box, setBox] = useState<BuyBox>(DEFAULT);
  const [items, setItems] = useState<Item[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [busy, setBusy] = useState(true);
  const [err, setErr] = useState("");
  const [saved, setSaved] = useState<"" | "saving" | "saved">("");
  const [savedBox, setSavedBox] = useState<BuyBox | null>(null);
  const [showFilters, setShowFilters] = useState(false);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [view, setView] = useState<"rows" | "cards">("rows");
  const [mode, setMode] = useState<"manual" | "ai">(compact ? "ai" : "manual");
  const [ask, setAsk] = useState("");
  const [asking, setAsking] = useState(false);
  const [refining, setRefining] = useState(false);
  const [chat, setChat] = useState<Msg[]>([{ who: "bot", text: GREETING, chips: GREETING_CHIPS }]);
  const chatEnd = useRef<HTMLDivElement>(null);
  useEffect(() => { chatEnd.current?.scrollIntoView({ block: "nearest" }); }, [chat]);
  // Demo: a card whose photo fails to load is dropped, so the feed stays presentable.
  const [broken, setBroken] = useState<Set<string>>(new Set());
  // Listings the dealer already opened a car file for (listing id → file id).
  const [tracked, setTracked] = useState<Map<string, string>>(new Map());
  const [tracking, setTracking] = useState("");
  useEffect(() => { trackedIds().then(setTracked); }, []);
  async function track(it: Item) {
    setTracking(it.id);
    const id = await trackDeal(it);
    setTracking("");
    if (id) setTracked((m) => new Map(m).set(it.id, id));
    else setErr("ההוספה למעקב נכשלה");
  }
  const dropBroken = (id: string) => demo && setBroken((b) => new Set(b).add(id));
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

  const load = useCallback(async (b: BuyBox, p: number): Promise<{ total: number; items: Item[] } | null> => {
    setBusy(true); setErr("");
    try {
      const res = await dealerFetch("/api/dealer/deals", { ...b, page: p });
      const data = await res.json();
      if (!res.ok) { setErr(data.error ?? "הטעינה נכשלה"); return null; }
      setTotal(data.total);
      if (p === 0) setSummary(data.summary ?? null);
      setItems((prev) => (p === 0 ? data.items : [...prev, ...data.items]));
      setPage(p);
      return data;
    } catch { setErr("הטעינה נכשלה. נסו שוב."); return null; }
    finally { setBusy(false); }
  }, []);

  // Saved buy box (stored on the account) and the previous visit, for "new" badges.
  useEffect(() => {
    try {
      lastVisit.current = Number(localStorage.getItem(VISIT_KEY)) || 0; localStorage.setItem(VISIT_KEY, String(Date.now()));
      if (localStorage.getItem(VIEW_KEY) === "cards") setView("cards");
    } catch {}
    // Buy preferences live in the business settings; older accounts kept them on the user profile.
    const sb = supabase();
    // A link from the market overview: the general market starts from the defaults, "my market" from the saved profile.
    const { mine, ...extra } = preset ?? {};
    const withPreset = (b: BuyBox): BuyBox => (preset ? { ...(mine ? b : { ...DEFAULT, sort: b.sort }), ...extra } : b);
    if (!sb) { load(withPreset(DEFAULT), 0); return; }
    Promise.all([loadBusiness(sb), sb.auth.getUser()]).then(([biz, { data }]) => {
      const stored = Object.keys(biz.settings.buy_box ?? {}).length ? (biz.settings.buy_box as BuyBox) : (data.user?.user_metadata?.buy_box as BuyBox | undefined);
      const b = { ...DEFAULT, ...(stored ?? {}) };
      const start = withPreset(b);
      setSavedBox(b); setBox(start); load(start, 0);
    });
  }, [load, preset]);

  const update = (p: Partial<BuyBox>) => { const b = { ...box, ...p }; setBox(b); setSaved(""); load(b, 0); };
  async function saveBox() {
    const sb = supabase();
    if (!sb) return;
    setSaved("saving");
    const { dropOnly: _d, newDays: _n, ...keep } = box;
    void _d; void _n;
    const { error } = await saveBusiness(sb, { buy_box: keep as Record<string, unknown> });
    if (error) { setSaved(""); return; }
    await logAction(sb, "business.buy_box", undefined, { box });
    setSavedBox(box); setSaved("saved");
  }
  const changed = !!savedBox && JSON.stringify({ ...savedBox, sort: undefined }) !== JSON.stringify({ ...box, sort: undefined, dropOnly: undefined, newDays: undefined });
  const resetBox = () => { if (savedBox) { setBox(savedBox); setSaved(""); load(savedBox, 0); } };
  const pickView = (v: "rows" | "cards") => { setView(v); try { localStorage.setItem(VIEW_KEY, v); } catch {} };
  // Removing a make also drops its models.
  const toggleMake = (m: string) => {
    const makes = toggle(box.makes, m);
    update({ makes, models: box.models?.filter((k) => makes.includes(modelNames.get(k)?.make ?? "")) });
  };
  // The assistant: questions about the screen get a short explanation; anything else is read as a search.
  async function send(text: string) {
    const q = text.trim();
    if (q.length < 2 || asking) return;
    setAsk("");
    const say = (m: Msg) => setChat((c) => [...c, m]);
    say({ who: "me", text: q });
    if (/^(להתחיל מחדש|איפוס|נקה)/.test(q)) {
      const b: BuyBox = { ...DEFAULT, sort: box.sort };
      setBox(b); setSaved(""); setRefining(false);
      const got = await load(b, 0);
      say({ who: "bot", text: `איפסתי את הסינון. ${got ? `מוצגים ${got.total.toLocaleString("he-IL")} רכבים מתחת לשווי השוק.` : ""} מה מחפשים?`, chips: GREETING_CHIPS.slice(0, 3) });
      return;
    }
    const faq = explain(q);
    if (faq) { say({ who: "bot", text: faq }); return; }
    setAsking(true);
    try {
      const res = await dealerFetch("/api/dealer/parse", { text: q });
      const data = await res.json();
      if (!res.ok) { say({ who: "bot", text: data.error ?? "לא הצלחתי להבין. נסו לנסח אחרת, למשל: \"פיקנטו עד 40 אלף, 2018 ומעלה\"." }); return; }
      // After the first search, each message refines the current filters ("רק פרטיים", "עד 100 אלף ק״מ").
      const b: BuyBox = refining ? { ...box, ...data.box } : { ...DEFAULT, sort: box.sort, ...data.box };
      setBox(b); setSaved(""); setRefining(true);
      const got = await load(b, 0);
      say({ who: "bot", text: resultReply(b, got, modelNames), chips: got?.total ? FOLLOW_UPS : undefined });
    } catch { say({ who: "bot", text: "משהו השתבש. נסו שוב." }); }
    finally { setAsking(false); }
  }
  function runAsk(e: React.FormEvent) { e.preventDefault(); send(ask); }
  const toggle = <T,>(arr: T[] | undefined, v: T) => (arr?.includes(v) ? arr.filter((x) => x !== v) : [...(arr ?? []), v]);
  // Filters in use, shown on the folded filter button.
  const activeCount = [box.minPrice, box.maxPrice, box.minYear, box.maxYear, box.maxKm, box.makes?.length, box.regions?.length, box.privateOnly, box.minSell].filter(Boolean).length;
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
          {(box.dropOnly || box.newDays) && (
            <p className="hunt__preset">
              <span className="flag flag--info">{box.dropOnly ? "רק מודעות שהורידו מחיר" : `רק מודעות שעלו ב־${box.newDays} הימים האחרונים`}</span>
              <button type="button" className="textlink" onClick={() => update({ dropOnly: undefined, newDays: undefined })}>הסרת הסינון</button>
              <Link href="/dealer/market" className="textlink">חזרה לסקירת השוק</Link>
            </p>
          )}
        </div>
        <div className="hunt__sort">
          <label className="field field--inline"><span className={compact ? "sr-only" : undefined}>מיון</span>
            <select value={box.sort} onChange={(e) => update({ sort: e.target.value as BuyBox["sort"] })}>
              <option value="roi">{compact ? "הכי משתלם" : "הכי משתלם (רווח ביחס להשקעה)"}</option>
              <option value="profit">רווח נקי גבוה</option>
              <option value="pct">הכי מתחת לשוק (%)</option>
              <option value="new">הכי חדשים</option>
              <option value="sell">הכי סחיר</option>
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
            <div className="hunt__ask">
              <div className="hchat" aria-live="polite">
                {chat.map((m, i) => (
                  <div key={i} className={`hchat__msg hchat__msg--${m.who}`}>
                    <p>{m.text}</p>
                    {m.chips && i === chat.length - 1 && !asking && (
                      <div className="hchat__chips">{m.chips.map((c) => <button key={c} type="button" className="chip" onClick={() => send(c)}>{c}</button>)}</div>
                    )}
                  </div>
                ))}
                {asking && <div className="hchat__msg hchat__msg--bot hchat__typing"><p>מחפש<span>.</span><span>.</span><span>.</span></p></div>}
                <div ref={chatEnd} />
              </div>
              <form className="hchat__form" onSubmit={runAsk}>
                <textarea rows={2} value={ask} onChange={(e) => setAsk(e.target.value)} maxLength={600} aria-label="מה אתם מחפשים?"
                  placeholder={"מה אתם מחפשים? או שאלו: מה זה רווח נקי?"}
                  onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(ask); } }} />
                <button className="btn btn--primary" disabled={asking || ask.trim().length < 2} aria-label="שליחה">{asking ? "…" : "שליחה"}</button>
              </form>
              <BoxSummary box={box} modelNames={modelNames} />
            </div>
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
          <label className="field"><span>סחירות מינימלית</span>
            <select value={box.minSell ?? ""} onChange={(e) => update({ minSell: n(e.target.value) })}>
              <option value="">הכול</option><option value="35">בינונית ומעלה (35+)</option><option value="55">טובה ומעלה (55+)</option><option value="75">גבוהה (75+)</option>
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
          <p className={`box-src ${changed ? "is-changed" : ""}`}>{changed ? <>שונה בחיפוש הזה · <button type="button" className="textlink" onClick={resetBox}>חזרה להעדפות השמורות</button></> : "לפי העדפות הרכישה השמורות של העסק"}</p>
          <button className="btn btn--primary btn--block" onClick={saveBox} disabled={saved === "saving"}>{saved === "saved" && !changed ? "✓ נשמר בהעדפות העסק" : saved === "saving" ? "שומר…" : "שמירה כהעדפות רכישה"}</button>
          <p className="muted small">ההעדפות נשמרות בהגדרות העסק (אפשר לראות אותן ב"העסק שלי") ונטענות בכל כניסה. רכבים שעלו מאז הביקור הקודם מסומנים "חדש".</p>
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
          {items.filter((it) => !broken.has(it.id)).map((it) => {
            const isNew = lastVisit.current > 0 && new Date(it.seenAt).getTime() > lastVisit.current;
            const carHref = it.sample ? `/dealer/calculator?id=${encodeURIComponent(it.id)}` : `/car/${it.id}`;
            return (
              <article key={it.id} className="hunt-card">
                <Link href={carHref} className="hunt-card__img">{it.imageUrl ? <img src={it.imageUrl} alt="" loading="lazy" decoding="async" width={96} height={72} onError={() => dropBroken(it.id)} /> : <span>אין תמונה</span>}</Link>
                <div className="hunt-card__main">
                  <div className="hunt-card__tags">
                    {isNew && <span className="tag tag--new">חדש</span>}
                    <span className="hunt-card__ago">{ago(it.seenAt)}</span>
                    {it.drop ? <span className="tag" title={`המחיר הראשון שראינו: ${ils(it.drop.from)}`}>ירד במחיר {it.drop.pct}%</span> : it.previousPrice && it.previousPrice > it.price ? <span className="tag">ירד במחיר</span> : null}
                    {it.republished && <span className="tag tag--info" title={`מודעה דומה (אותו דגם, שנה, ק״מ ואזור) ירדה ${it.republished.gapDays ? `${it.republished.gapDays} ימים` : "זמן קצר"} לפני שזו עלתה, במחיר ${ils(it.republished.prevPrice)}`}>פורסם מחדש</span>}
                    {it.sellerType === "dealer" && <span className="tag">סוחר</span>}
                    {it.suspicious && <span className="tag tag--warn" title={it.floor ? `נמוך מהמחיר הסביר הנמוך בשוק (${ils(it.floor)})` : undefined}>מחיר חשוד – לבדוק לפני קנייה</span>}
                  </div>
                  <h3><Link href={carHref}>{makeHe(it.make)} {it.model} {it.year}</Link></h3>
                  <p className="muted">{kmFmt(it.km)}{it.hand ? ` · יד ${it.hand}` : ""}{it.city ? ` · ${it.city}` : ""}</p>
                  {it.sellIn ? <SellIndex input={it.sellIn} sample={it.sample} /> : <p className={`hunt-card__speed flip__speed--${it.speed}`}>{SPEED_HE[it.speed]}</p>}
                </div>
                <div className="hunt-card__money">
                  <div><span>מבוקש</span><b className="num">{ils(it.price)}</b></div>
                  <div><span>שווי שוק</span><b className="num">{ils(it.estimate)}</b></div>
                  <div className="hunt-card__gross"><span>רווח נקי משוער</span><b className="num">{ils(it.net)}</b><em><span>{it.roi}% על ההשקעה</span> <span>{it.pct}% מתחת לשוק</span></em></div>
                </div>
                <div className="hunt-card__actions">
                  <Link href={`/dealer/calculator?id=${encodeURIComponent(it.id)}`} className="btn btn--primary btn--sm">חישוב עסקה</Link>
                  {tracked.has(it.id)
                    ? <Link href="/dealer/tracked" className="btn btn--ghost btn--sm hunt-card__tracked">✓ במעקב</Link>
                    : <button type="button" className="btn btn--ghost btn--sm" onClick={() => track(it)} disabled={tracking === it.id}>{tracking === it.id ? "מוסיף…" : "+ למעקב"}</button>}
                  <a href={it.sample ? `/dealer/ad/${encodeURIComponent(it.id)}` : it.sourceUrl ?? `/car/${it.id}`} target="_blank" rel="noreferrer" className="btn btn--ghost btn--sm">למודעה</a>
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

interface Msg { who: "bot" | "me"; text: string; chips?: string[] }

const GREETING_CHIPS = ["רכב קטן עד 40 אלף, 2018 ומעלה", "משפחתי עד 70 אלף, רק פרטיים", "הכי מתחת לשוק בצפון", "מה זה רווח נקי?", "איך אתם יודעים מה שווי השוק?"];
const FOLLOW_UPS = ["רק פרטיים", "עד 100 אלף ק״מ", "מה זה מחיר חשוד?", "איך מחושב הרווח?", "להתחיל מחדש"];
const GREETING =
  "היי, אני העוזר האישי של ציד העסקאות. כתבו לי במילים שלכם מה אתם מחפשים, ואני אסנן בשבילכם את המודעות ואסביר מה מצאתי. אפשר גם לשאול אותי על כל מספר במסך.";

/** Short answers to questions about what the screen shows. */
const FAQ: [RegExp, string][] = [
  [/סחיר/, "מדד הסחירות (0–100) מעריך כמה קל ומהר יהיה למכור את הרכב ביחס לרכבים דומים: ביקוש (כמה מודעות דומות ירדו לאחרונה), מחיר ביחס לשוק, כמה רכבים מתחרים מוצעים עכשיו וכמה זמן מודעות דומות באוויר. הוא לא מודד רווח ולא מבטיח מכירה. לחצו על המדד בכרטיס כדי לראות את הפירוט, ובסינון אפשר לבחור סחירות מינימלית."],
  [/רווח|מחושב|נקי|להרוויח/, "רווח נקי משוער = מחיר המכירה הצפוי (3% מתחת לשווי השוק) פחות המחיר המבוקש ופחות עלות הכנה: טסט, טיפול, ניקוי, העברה ופרסום, ועוד בלמים וצמיגים לרכב עם הרבה ק״מ. \"על ההשקעה\" אומר כמה מרוויחים על כל שקל שנכנס לרכב. במחשבון אפשר לשים את המחירים של המוסך שלכם."],
  [/שווי|שוק|הערכה|יודעים/, "שווי השוק מחושב מרכבים דומים שמוצעים עכשיו למכירה: אותו דגם, שנתון קרוב, עם תיקון לפי קילומטראז׳ ויד. ככל שיש יותר רכבים דומים, ההערכה בטוחה יותר, והמיון מוריד בדירוג רכבים שההערכה שלהם פחות ודאית."],
  [/חשוד|מוזר|זול מדי/, "\"מחיר חשוד\" אומר שהמחיר נמוך מהמחיר הסביר הנמוך בשוק לרכב כזה. לפעמים זו עסקה, אבל לרוב זה רמז לתאונה, לתקלה או למודעה לא אמינה (למשל מקדמה שנרשמה כמחיר). כדאי לבדוק לפני שנוסעים."],
  [/מהר|לאט|ימים|נמכר/, "\"נמכר מהר\" או \"נמכר לאט\" נמדד לפי כמה ימים רכבים דומים (אותו דגם, שנה ±2) נשארים באוויר. רכב שנמכר מהר מחזיר את הכסף מהר, ולכן מקבל עדיפות במיון \"הכי משתלם\"."],
  [/מיון|משתלם|דירוג|סדר/, "\"הכי משתלם\" מדרג לפי הרווח ביחס לכסף שמושקע ברכב, ומתחשב גם בכמה ההערכה בטוחה ובכמה מהר הדגם נמכר. אפשר למיין גם לפי רווח נקי, לפי אחוז מתחת לשוק או לפי המודעות החדשות."],
  [/חדש|עדכון|מתעדכן/, "המודעות נסרקות כל יום ממקורות יד שנייה. רכבים שעלו מאז הביקור הקודם שלכם מסומנים \"חדש\"."],
];
function explain(q: string): string | null {
  if (!/[?？]|^(מה|איך|למה|כמה|מתי|האם|תסביר|הסבר)/.test(q.trim())) return null;
  // A question with numbers or car names ("מה יש עד 40 אלף?") is a search, not a question about the screen.
  if (/\d/.test(q)) return null;
  return FAQ.find(([r]) => r.test(q))?.[1] ?? null;
}

/** The assistant's reply after a search: what it understood, how many deals, and the best one. */
function resultReply(b: BuyBox, got: { total: number; items: Item[] } | null, modelNames: Map<string, { make: string; name: string }>): string {
  if (!got) return "לא הצלחתי לטעון תוצאות. נסו שוב.";
  const parts = describeBox(b, modelNames);
  const what = parts.length ? `הבנתי: ${parts.join(" · ")}.` : "לא זיהיתי דרישות מיוחדות, אז אני מציג את כל העסקאות.";
  if (!got.total) return `${what} כרגע אין רכבים שמתאימים לכל התנאים. נסו להרחיב את טווח המחיר או את השנים.`;
  const top = got.items[0];
  const avgNet = Math.round(got.items.slice(0, 10).reduce((s, i) => s + i.net, 0) / Math.min(10, got.items.length) / 100) * 100;
  return `${what} מצאתי ${got.total.toLocaleString("he-IL")} רכבים מתחת לשווי השוק. ` +
    `הכי משתלם עכשיו: ${makeHe(top.make)} ${top.model} ${top.year} ב־${ils(top.price)}, ${top.pct}% מתחת לשוק, רווח נקי משוער ${ils(top.net)}. ` +
    `בעשרת הראשונים הרווח הנקי הממוצע הוא כ־${ils(avgNet)}. לחצו "חישוב עסקה" ליד רכב כדי לראות כמה מקסימום לשלם.`;
}

function describeBox(box: BuyBox, modelNames: Map<string, { make: string; name: string }>): string[] {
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
  if (box.minGapPct && box.minGapPct !== 7) parts.push(`לפחות ${box.minGapPct}% מתחת לשוק`);
  if (box.minSell) parts.push(`סחירות ${box.minSell}+`);
  return parts;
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
  if (box.minSell) parts.push(`סחירות ${box.minSell}+`);
  if (!parts.length) return null;
  return <div className="hunt__understood"><span className="field-label">מה הבנו</span><div className="chip-set">{parts.map((p) => <span key={p} className="chip on">{p}</span>)}</div></div>;
}
