"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabaseBrowser";
import { logAction } from "@/lib/actions";
import { estimatePrep } from "@/lib/flip";
import { computeDeal, fourValues } from "@/lib/dealMath";
import { overheadPerCar, SYSTEM_DEFAULTS, type BusinessSettings } from "@/lib/business";
import type { CarSource, DealerCar } from "@/lib/dealerTypes";
import type { SellInput } from "@/lib/sellability";
import { ils, makeHe } from "@/lib/i18n";
import { dealerFetch, type Dealer } from "./useDealer";
import { loadBusiness } from "./businessClient";
import { uploadPhoto } from "./photoUpload";
import { useDictation } from "./useDictation";
import SellIndex from "./SellIndex";

type Method = "link" | "image" | "text" | "manual";
const METHODS: [Method, string][] = [["link", "קישור למודעה"], ["image", "צילום מסך"], ["text", "טקסט או הקלטה"], ["manual", "הזנה ידנית"]];
const YEARS = Array.from({ length: 30 }, (_, i) => new Date().getFullYear() - i);
const n = (v: string) => { const x = parseInt(v.replace(/[^\d]/g, ""), 10); return Number.isFinite(x) ? x : 0; };
const fmt = (v: number) => (v ? v.toLocaleString("he-IL") : "");

interface Form { make: string; model: string; year: number; km: number; hand: number; price: number; gearbox: string; fuel: string; city: string }
const EMPTY: Form = { make: "", model: "", year: 0, km: 0, hand: 0, price: 0, gearbox: "unknown", fuel: "unknown", city: "" };
interface Analysis { value: { estimate: number; low: number; high: number; floor: number; recommended: number; comparables: number; basis: string }; sellIn?: SellInput }

/**
 * A deal from outside the feed: a link to a listing the site holds, a screenshot of an ad, a description
 * (typed or dictated), or plain fields. Whatever is extracted fills the same form, missing details are
 * flagged (never guessed), and the existing analysis runs on it. Saved as a tracked car file, so the
 * inspection, purchase and inventory continue from it without typing anything again.
 */
export default function AddDeal({ dealer, index }: { dealer: Dealer; index: Record<string, string[]> }) {
  const router = useRouter();
  const [method, setMethod] = useState<Method>("link");
  const [f, setF] = useState<Form>(EMPTY);
  const [link, setLink] = useState("");
  const [text, setText] = useState("");
  const [listingId, setListingId] = useState<string | null>(null);
  const [srcUrl, setSrcUrl] = useState<string | undefined>();
  const [photos, setPhotos] = useState<string[]>([]);
  const [linkImg, setLinkImg] = useState<string | undefined>();
  const [busy, setBusy] = useState<"" | "extract" | "upload" | "analyse" | "save">("");
  const [msg, setMsg] = useState<{ err?: boolean; text: string } | null>(null);
  const [a, setA] = useState<Analysis | null>(null);
  const [biz, setBiz] = useState<BusinessSettings | null>(null);
  const dict = useDictation(setText);
  const makes = useMemo(() => Object.keys(index).sort((x, y) => makeHe(x).localeCompare(makeHe(y), "he")), [index]);
  useEffect(() => { const sb = supabase(); if (sb) loadBusiness(sb).then((b) => setBiz(b.settings)); }, []);

  const set = (p: Partial<Form>) => { setF((x) => ({ ...x, ...p })); setA(null); };
  // Match extracted names to the catalogue spelling the market data uses.
  function fill(c: Partial<Form>) {
    const mk = makes.find((m) => m.toLowerCase() === (c.make ?? "").toLowerCase()) ?? c.make ?? "";
    const md = (index[mk] ?? []).find((m) => m.toLowerCase() === (c.model ?? "").toLowerCase()) ?? c.model ?? "";
    setF({ ...EMPTY, ...Object.fromEntries(Object.entries(c).filter(([, v]) => v !== undefined && v !== null)), make: mk, model: md } as Form);
    setA(null);
  }

  async function extract(body: unknown) {
    setBusy("extract"); setMsg(null);
    const res = await dealerFetch("/api/dealer/extract", body).catch(() => null);
    const d = res ? await res.json().catch(() => ({})) : {};
    setBusy("");
    if (!res?.ok) { setMsg({ err: true, text: d.error ?? "החילוץ נכשל" }); if (d.manual) setMethod("manual"); return; }
    fill(d.car);
    setListingId(d.listingId ?? null); setSrcUrl(d.sourceUrl);
    // The photo of a linked listing belongs to that car only: replace it when the details change.
    setPhotos((p) => { const own = p.filter((u) => u !== linkImg); return d.imageUrl ? [d.imageUrl, ...own.filter((u) => u !== d.imageUrl)] : own; });
    setLinkImg(d.imageUrl);
    setMsg({ text: "הפרטים מולאו. בדקו, השלימו מה שחסר והמשיכו לניתוח." });
  }

  async function addPhotos(files: FileList | null, forExtract = false) {
    if (!files?.length) return;
    setBusy("upload");
    const urls: string[] = [];
    for (const file of [...files].slice(0, forExtract ? 1 : 8)) { const u = await uploadPhoto(file); if (u) urls.push(u); }
    setBusy("");
    if (!urls.length) return setMsg({ err: true, text: "ההעלאה נכשלה" });
    if (forExtract) return extract({ image: urls[0] });
    setPhotos((p) => [...p, ...urls].slice(0, 12));
  }

  const missing = [!f.make && "יצרן", !f.model && "דגם", !f.year && "שנה"].filter(Boolean) as string[];
  const soft = [!f.km && "קילומטראז׳", !f.price && "מחיר מבוקש", !f.hand && "יד"].filter(Boolean) as string[];

  async function analyse() {
    if (missing.length) return;
    setBusy("analyse"); setMsg(null);
    const body = listingId ? { id: listingId } : { car: { make: f.make, model: f.model, year: f.year, km: f.km || undefined, hand: f.hand || undefined, gearbox: f.gearbox === "unknown" ? undefined : f.gearbox, fuel: f.fuel === "unknown" ? undefined : f.fuel } };
    const res = await dealerFetch("/api/dealer/flip", body).catch(() => null);
    const d = res ? await res.json().catch(() => ({})) : {};
    setBusy("");
    if (!res?.ok) return setMsg({ err: true, text: d.error ?? "הניתוח נכשל" });
    // A described car is valued at the recommended price; with an asking price, sellability is judged at that price.
    setA({ value: d.value, sellIn: d.sellIn && f.price ? { ...d.sellIn, price: f.price } : d.sellIn });
  }

  async function save(then: "tracked" | "inspect" | "bought") {
    const sb = supabase();
    if (!sb || !a || missing.length) return;
    setBusy("save");
    const prep = estimatePrep({ year: f.year, km: f.km });
    const source: CarSource = { title: `${makeHe(f.make)} ${f.model} ${f.year}`, price: f.price || undefined, estimate: a.value.estimate, prep, url: srcUrl ?? (listingId ? `/car/${listingId}` : undefined), imageUrl: photos[0], comparables: a.value.comparables, trackedAt: new Date().toISOString() } as CarSource;
    const row: Partial<DealerCar> & Record<string, unknown> = {
      listing_id: listingId, make: f.make, model: f.model, year: f.year, km: f.km || null, hand: f.hand || null, city: f.city || null,
      gearbox: f.gearbox === "unknown" ? null : f.gearbox, fuel: f.fuel === "unknown" ? null : f.fuel,
      photos, tasks: [], source: { ...source, manual: method } as CarSource, status: then === "bought" ? "bought" : "tracking",
      target_price: Math.round((a.value.recommended) / 100) * 100,
      ...(then === "bought" ? { bought_price: f.price || null, bought_at: new Date().toISOString().slice(0, 10) } : {}),
    };
    const { data, error } = await sb.from("automoto_dealer_cars").insert(row).select("id").single();
    setBusy("");
    if (error || !data) return setMsg({ err: true, text: "השמירה נכשלה" });
    await logAction(sb, "deal.manual", { type: "car", id: data.id }, { method, price: f.price, status: row.status });
    router.push(then === "inspect" ? `/dealer/inspect?car=${data.id}` : then === "bought" ? `/dealer/inventory?car=${data.id}` : "/dealer/tracked");
  }

  const vals = a ? fourValues(a.value) : null;
  const deal = a && biz !== undefined ? (() => {
    const base = { sale: a.value.recommended, prep: estimatePrep({ year: f.year, km: f.km }), days: biz?.target_days ?? SYSTEM_DEFAULTS.target_days, financeRate: biz?.finance_rate ?? SYSTEM_DEFAULTS.finance_rate, dailyCost: biz?.daily_cost ?? 0, overhead: biz ? overheadPerCar(biz) ?? 0 : 0, targetProfit: biz?.target_profit ?? SYSTEM_DEFAULTS.target_profit };
    const maxBuy = computeDeal({ ...base, buy: 0 }).maxBuy;
    return { base, maxBuy, at: f.price ? computeDeal({ ...base, buy: f.price }) : null };
  })() : null;

  return (
    <div className="add">
      <div className="hunt__bar"><div>
        <h1>הוספת עסקה ידנית</h1>
        <p className="muted">רכב שמצאתם מחוץ לציד העסקאות: קישור, צילום מסך של מודעה, תיאור בקול או הזנה ידנית. נחלץ מה שאפשר, נסמן מה שחסר, ונריץ את אותו ניתוח.</p>
      </div></div>
      {dealer.is_demo && <p className="demo-note">חשבון הדמיה: אפשר לנסות עם כל רכב. הנתונים נשמרים רק בחשבון ההדמיה.</p>}

      <section className="biz__block">
        <div className="seg" role="tablist" aria-label="דרך ההוספה">
          {METHODS.map(([k, l]) => <button key={k} role="tab" aria-selected={method === k} className={method === k ? "on" : ""} onClick={() => setMethod(k)}>{l}</button>)}
        </div>
        {method === "link" && (
          <form className="add__row" onSubmit={(e) => { e.preventDefault(); extract({ url: link }); }}>
            <input className="input" dir="ltr" placeholder="https://…" value={link} onChange={(e) => setLink(e.target.value)} aria-label="קישור למודעה" />
            <button className="btn btn--primary" disabled={!link.trim() || busy !== ""}>{busy === "extract" ? "בודק…" : "שליפת פרטים"}</button>
            <p className="muted small">נתמכות מודעות שכבר נמצאות במאגר של AutoMoto (כולל קישור לעמוד רכב באתר). מאתרים אחרים לא מושכים נתונים אוטומטית, אז עדיף צילום מסך.</p>
          </form>
        )}
        {method === "image" && (
          <div className="add__row">
            <label className="btn btn--primary">{busy === "upload" || busy === "extract" ? "קורא…" : "העלאת צילום מסך של המודעה"}<input type="file" accept="image/*" hidden onChange={(e) => addPhotos(e.target.files, true)} /></label>
            <p className="muted small">העוזר קורא רק מה שכתוב או נראה בבירור. מה שלא מופיע יישאר ריק.</p>
          </div>
        )}
        {method === "text" && (
          <form className="add__row" onSubmit={(e) => { e.preventDefault(); extract({ text }); }}>
            <span className="insp__notes">
              <textarea className="input" rows={3} maxLength={4000} value={text} onChange={(e) => setText(e.target.value)} placeholder="למשל: מאזדה 3 2019, 95 אלף ק״מ, יד שנייה, מבקשים 68 אלף, בחיפה" aria-label="תיאור הרכב" />
              {dict.supported && <button type="button" className={`agent__mic ${dict.listening ? "on" : ""}`} onClick={() => dict.toggle(text ? `${text} ` : "")} aria-label={dict.listening ? "עצירת הקלטה" : "הקלטה קולית"} aria-pressed={dict.listening}>🎙</button>}
            </span>
            <button className="btn btn--primary" disabled={text.trim().length < 8 || busy !== ""}>{busy === "extract" ? "מחלץ…" : "חילוץ פרטים"}</button>
          </form>
        )}
        {msg && <p className={`form-msg ${msg.err ? "form-msg--err" : ""}`} role={msg.err ? "alert" : undefined}>{msg.text}</p>}
      </section>

      <section className="biz__block">
        <h2>פרטי הרכב</h2>
        <div className="add__grid">
          <label className={`field ${!f.make ? "is-missing" : ""}`}><span>יצרן *</span>
            <select className="input" value={f.make} onChange={(e) => set({ make: e.target.value, model: "" })}><option value="">בחרו</option>{f.make && !makes.includes(f.make) && <option value={f.make}>{f.make}</option>}{makes.map((m) => <option key={m} value={m}>{makeHe(m)}</option>)}</select></label>
          <label className={`field ${!f.model ? "is-missing" : ""}`}><span>דגם *</span>
            <select className="input" value={f.model} onChange={(e) => set({ model: e.target.value })} disabled={!f.make}><option value="">בחרו</option>{f.model && !(index[f.make] ?? []).includes(f.model) && <option value={f.model}>{f.model}</option>}{(index[f.make] ?? []).map((m) => <option key={m} value={m}>{m}</option>)}</select></label>
          <label className={`field ${!f.year ? "is-missing" : ""}`}><span>שנה *</span>
            <select className="input" value={f.year || ""} onChange={(e) => set({ year: n(e.target.value) })}><option value="">בחרו</option>{YEARS.map((y) => <option key={y} value={y}>{y}</option>)}</select></label>
          <label className="field"><span>ק״מ</span><input className="input num" inputMode="numeric" value={fmt(f.km)} onChange={(e) => set({ km: n(e.target.value) })} /></label>
          <label className="field"><span>יד</span><input className="input num" inputMode="numeric" value={f.hand || ""} onChange={(e) => set({ hand: Math.min(15, n(e.target.value)) })} /></label>
          <label className="field"><span>מחיר מבוקש (₪)</span><input className="input num" inputMode="numeric" value={fmt(f.price)} onChange={(e) => set({ price: n(e.target.value) })} /></label>
          <label className="field"><span>תיבת הילוכים</span><select className="input" value={f.gearbox} onChange={(e) => set({ gearbox: e.target.value })}><option value="unknown">לא ידוע</option><option value="automatic">אוטומט</option><option value="manual">ידני</option></select></label>
          <label className="field"><span>עיר</span><input className="input" value={f.city} maxLength={40} onChange={(e) => set({ city: e.target.value })} /></label>
        </div>
        {(missing.length > 0 || soft.length > 0) && <p className="add__missing">{missing.length > 0 && <>חובה להשלים: <b>{missing.join(", ")}</b>. </>}{soft.length > 0 && <>חסר (משפר את הדיוק): {soft.join(", ")}.</>}</p>}
        <div className="insp__gallery">
          {photos.map((u) => <span key={u} className="insp__thumb"><img src={u} alt="" loading="lazy" /><button type="button" onClick={() => setPhotos((p) => p.filter((x) => x !== u))} aria-label="הסרת תמונה">✕</button></span>)}
          <label className="btn btn--ghost btn--sm">{busy === "upload" ? "מעלה…" : "+ תמונות של הרכב"}<input type="file" accept="image/*" multiple hidden onChange={(e) => addPhotos(e.target.files)} /></label>
        </div>
        <button className="btn btn--primary" onClick={analyse} disabled={missing.length > 0 || busy !== ""}>{busy === "analyse" ? "מנתח…" : "ניתוח העסקה"}</button>
      </section>

      {a && vals && deal && (
        <section className="biz__block">
          <h2>הניתוח</h2>
          <div className="biz__box"><dl>
            <div><dt>שווי תקין</dt><dd className="num">{ils(vals.normal)}</dd></div>
            <div><dt>אחרי השבחה</dt><dd className="num">{ils(vals.improved)}</dd></div>
            <div><dt>מכירה מהירה</dt><dd className="num">{ils(vals.quick)}</dd></div>
            <div><dt>מחיר קנייה מרבי ליעד הרווח</dt><dd className="num"><b>{ils(deal.maxBuy)}</b></dd></div>
            {deal.at && <div><dt>רווח אחרי תקורה במחיר המבוקש</dt><dd className={`num ${deal.at.afterOverhead < 0 ? "neg" : ""}`}>{ils(deal.at.afterOverhead)}</dd></div>}
            {f.price > 0 && <div><dt>המבוקש מול המקסימום</dt><dd className={`num ${f.price > deal.maxBuy ? "neg" : ""}`}>{f.price > deal.maxBuy ? `${ils(f.price - deal.maxBuy)} מעל` : `${ils(deal.maxBuy - f.price)} מתחת`}</dd></div>}
          </dl></div>
          {a.sellIn && <div className="add__sell"><SellIndex input={a.sellIn} /></div>}
          <p className="muted small">לפי {a.value.comparables} רכבים דומים (מחירים מבוקשים, לא מכירות מאומתות). הכנה משוערת {ils(deal.base.prep)} עד שתיעשה בדיקה; ימים, מימון ותקורה מהגדרות העסק. תיקונים וסיכונים יחושבו בבדיקת הרכב.</p>
          {f.price > 0 && f.price < a.value.floor && <p className="form-msg form-msg--err">⚠ המחיר המבוקש נמוך מהמחיר הסביר בשוק ({ils(a.value.floor)}). לבדוק היטב לפני קנייה.</p>}
          <div className="add__acts">
            <button className="btn btn--primary" onClick={() => save("tracked")} disabled={busy !== ""}>שמירה למעקב</button>
            <button className="btn btn--ghost" onClick={() => save("inspect")} disabled={busy !== ""}>שמירה ובדיקת רכב</button>
            <button className="btn btn--ghost" onClick={() => save("bought")} disabled={busy !== "" || !f.price}>{f.price ? `קניתי ב־${ils(f.price)}` : "קניתי"}</button>
          </div>
          <p className="muted small">כבר במעקב? הוא יופיע ב<Link href="/dealer/tracked" className="textlink">עסקאות במעקב</Link>, ומשם ממשיכים לבדיקה, לקנייה ולמלאי.</p>
        </section>
      )}
    </div>
  );
}
