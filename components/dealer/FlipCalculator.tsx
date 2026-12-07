"use client";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { COST_PRESETS, SPEED_HE, defaultProfit, itemTotal, type CostItem, type Liquidity } from "@/lib/flip";
import { computeDeal, fourValues, scenarios, SCENARIO_HE } from "@/lib/dealMath";
import { overheadPerCar, SYSTEM_DEFAULTS, type BusinessSettings } from "@/lib/business";
import { loadBusiness } from "./businessClient";
import { REPAIR_COVERS, repairTasks, repairsTotal, type CarAnalysis } from "@/lib/repairs";
import { ils, kmFmt, makeHe } from "@/lib/i18n";
import { useRouter } from "next/navigation";
import { logAction } from "@/lib/actions";
import { supabase } from "@/lib/supabaseBrowser";
import { newTaskId } from "@/lib/dealerTypes";
import { dealerFetch } from "./useDealer";
import SellIndex from "./SellIndex";
import type { SellInput } from "@/lib/sellability";
import ValueChart, { type Point } from "@/components/ValueChart";
import MarketChart from "@/components/MarketChart";
import type { MakeInsight } from "@/lib/insights";

/** Market overview for the empty calculator (what the old "market prices" page showed). */
export interface MarketView { chart: MakeInsight[]; bestMakes: MakeInsight[]; total: number }

interface FlipData {
  listing: null | { id: string; title: string; make: string; model: string; year: number; km: number; hand?: number; price: number; city?: string; imageUrl?: string; sourceUrl?: string; testValidUntil?: string; sample?: boolean; photoCredit?: string };
  car: { make: string; model: string; year: number; km?: number; hand?: number };
  value: { estimate: number; low: number; high: number; floor: number; recommended: number; comparables: number; basis: string; newPrice?: number; newPriceYear?: number; adjustments: { label: string; pct: number }[] };
  liquidity: Liquidity;
  points: Point[];
  sellIn?: SellInput;
}

const YEARS = Array.from({ length: 25 }, (_, i) => new Date().getFullYear() - i);
const COSTS_KEY = "automoto:dealer-costs";
const n = (v: string) => { const x = parseInt(v.replace(/[^\d]/g, ""), 10); return Number.isFinite(x) ? x : 0; };
const numFmt = (v: number) => (v ? v.toLocaleString("he-IL") : "");

interface Row extends CostItem { on: boolean }

function loadRows(): Row[] {
  let saved: Record<string, number> = {};
  try { saved = JSON.parse(localStorage.getItem(COSTS_KEY) ?? "{}"); } catch {}
  return COST_PRESETS.map((c) => ({ ...c, amount: saved[c.key] ?? c.amount, qty: c.unit ? 1 : undefined, on: ["test", "wash", "transfer", "ads"].includes(c.key) }));
}

export default function FlipCalculator({ index, listingId, market }: { index: Record<string, string[]>; listingId?: string; market?: MarketView }) {
  const makes = useMemo(() => Object.keys(index).sort((a, b) => makeHe(a).localeCompare(makeHe(b), "he")), [index]);
  const [f, setF] = useState({ make: "", model: "", year: "", km: "", hand: "2", ownership: "private", accidents: "none" });
  const [state, setState] = useState<{ kind: "idle" | "busy" | "ok" | "err"; msg?: string; d?: FlipData }>({ kind: listingId ? "busy" : "idle" });
  const [rows, setRows] = useState<Row[]>(COST_PRESETS.map((c) => ({ ...c, on: false })));
  const [sale, setSale] = useState(0);
  const [profit, setProfit] = useState(0);
  const [ask, setAsk] = useState(0);
  // Business defaults (העסק שלי) and this deal's changes to them.
  const [biz, setBiz] = useState<BusinessSettings | null>(null);
  const [ov, setOv] = useState<Partial<Record<TimeKey, number>>>({});
  // A car file for this listing with an inspection: its repairs come in as one cost line.
  const [insp, setInsp] = useState<{ carId: string; total: number; count: number; covers: string[]; tasks: { key: string; label: string; cost: number }[] } | null>(null);
  const bizRef = useRef<BusinessSettings | null>(null);
  bizRef.current = biz;
  const set = (p: Partial<typeof f>) => setF({ ...f, ...p });
  const router = useRouter();
  const [buying, setBuying] = useState(false);

  useEffect(() => { setRows(loadRows()); const sb = supabase(); if (sb) loadBusiness(sb).then((b) => setBiz(b.settings)).catch(() => {}); }, []);
  const defaults: Record<TimeKey, { v: number; src: "biz" | "sys" }> = {
    days: biz?.target_days ? { v: biz.target_days, src: "biz" } : { v: SYSTEM_DEFAULTS.target_days, src: "sys" },
    rate: biz?.finance_rate !== null && biz?.finance_rate !== undefined ? { v: biz.finance_rate, src: "biz" } : { v: SYSTEM_DEFAULTS.finance_rate, src: "sys" },
    daily: biz?.daily_cost !== null && biz?.daily_cost !== undefined ? { v: biz.daily_cost, src: "biz" } : { v: SYSTEM_DEFAULTS.daily_cost, src: "sys" },
    overhead: biz && overheadPerCar(biz) !== null ? { v: overheadPerCar(biz)!, src: "biz" } : { v: 0, src: "sys" },
  };
  const tv = (k: TimeKey) => ov[k] ?? defaults[k].v;
  // Settings that arrive after the car: switch the untouched default profit to the business target.
  useEffect(() => {
    const rec = state.d?.value.recommended;
    if (biz?.target_profit && rec && profit === defaultProfit(rec)) setProfit(biz.target_profit);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [biz]);

  // "I bought it": the car goes into the inventory with the price paid, the planned sale and the prep tasks.
  async function bought() {
    const d = state.d;
    if (!d) return;
    setBuying(true);
    const sb = supabase()!;
    const row = {
      listing_id: d.listing?.id ?? null, make: d.car.make, model: d.car.model, year: d.car.year,
      km: d.listing?.km || d.car.km || null, hand: d.listing?.hand ?? d.car.hand ?? null, city: d.listing?.city ?? null,
      bought_price: ask || res.maxBuy, bought_at: new Date().toISOString().slice(0, 10), target_price: sale, planned_profit: atBuy.afterOverhead, status: "bought",
      tasks: [
        ...items.map((c) => ({ id: newTaskId(), key: c.key, label: c.unit && (c.qty ?? 1) > 1 ? `${c.label} (${c.qty})` : c.label, cost: itemTotal(c), done: false })),
        ...(insp?.tasks ?? []).map((t) => ({ id: newTaskId(), ...t, done: false })),
      ],
      // Everything the decision rested on, so the result can later be compared with what happened.
      assumptions: {
        sale, profit, ask, maxBuy: res.maxBuy, costs: res.costs, basis: d.value.basis, comparables: d.value.comparables,
        days: tv("days"), financeRate: tv("rate"), dailyCost: tv("daily"), overhead: tv("overhead"),
        sources: Object.fromEntries((Object.keys(defaults) as TimeKey[]).map((k) => [k, k in ov ? "deal" : defaults[k].src])),
        finance: atBuy.finance, holding: atBuy.holding, direct: atBuy.direct, afterOverhead: atBuy.afterOverhead,
        values: { normal: vals.normal, improved: vals.improved, quick: vals.quick, current: vals.current },
        scenarios: scen.map((x) => ({ key: x.key, sale: x.sale, prep: x.prep, days: x.days, direct: x.direct, afterOverhead: x.afterOverhead })),
        sell: d.sellIn ? true : undefined, at: new Date().toISOString(),
      },
    };
    // A deal already tracked keeps its file: the purchase continues it instead of opening a new one.
    const { data: have } = d.listing?.id
      ? await sb.from("automoto_dealer_cars").select("id").eq("listing_id", d.listing.id).eq("status", "tracking").limit(1)
      : { data: null };
    const { data, error } = have?.[0]
      ? await sb.from("automoto_dealer_cars").update({ ...row, updated_at: new Date().toISOString() }).eq("id", have[0].id).select("id").single()
      : await sb.from("automoto_dealer_cars").insert(row).select("id").single();
    setBuying(false);
    if (error || !data) return setState({ ...state, kind: "err", msg: "ההוספה למלאי נכשלה" });
    await logAction(sb, "deal.buy", { type: "car", id: data.id }, { price: row.bought_price, from: "calculator" });
    router.push(`/dealer/inventory?car=${data.id}`);
  }
  const saveAmount = (key: string, amount: number) => {
    try { const s = JSON.parse(localStorage.getItem(COSTS_KEY) ?? "{}"); s[key] = amount; localStorage.setItem(COSTS_KEY, JSON.stringify(s)); } catch {}
  };

  function apply(d: FlipData) {
    setState({ kind: "ok", d });
    setSale(d.value.recommended);
    setProfit(bizRef.current?.target_profit || defaultProfit(d.value.recommended));
    setOv({});
    setAsk(d.listing?.price ?? 0);
  }

  async function run(body: unknown) {
    setState({ kind: "busy" });
    try {
      const res = await dealerFetch("/api/dealer/flip", body);
      const data = await res.json();
      if (!res.ok) return setState({ kind: "err", msg: data.error });
      apply(data);
    } catch { setState({ kind: "err", msg: "משהו השתבש. נסו שוב." }); }
  }

  useEffect(() => { if (listingId) run({ id: listingId }); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [listingId]);
  useEffect(() => {
    const sb = supabase();
    if (!listingId || !sb) return;
    sb.from("automoto_dealer_cars").select("id,analysis").eq("listing_id", listingId).limit(1).then(({ data }) => {
      const a = data?.[0]?.analysis as CarAnalysis | null | undefined;
      if (!data?.[0] || !a?.repairs?.length) return;
      const inc = a.repairs.filter((r) => r.include);
      const covers = [...new Set(inc.map((r) => REPAIR_COVERS[r.key]).filter(Boolean))];
      setInsp({ carId: data[0].id as string, total: repairsTotal(a.repairs) + (a.maintenance ?? []).filter((m) => m.include).reduce((t, m) => t + Math.round((m.low + m.high) / 2), 0), count: inc.length, covers, tasks: repairTasks(a.repairs, a.maintenance) });
      // The same work is never counted twice: preset lines the repairs already cover are switched off.
      setRows((rs) => rs.map((r) => (covers.includes(r.key) ? { ...r, on: false } : r)));
    });
  }, [listingId]);

  const items = rows.filter((r) => r.on);
  const costs = items.reduce((t, c) => t + itemTotal(c), 0) + (insp?.total ?? 0);
  const base = { sale, prep: costs, days: tv("days"), financeRate: tv("rate"), dailyCost: tv("daily"), overhead: tv("overhead"), targetProfit: profit };
  const maxBuy = computeDeal({ ...base, buy: 0 }).maxBuy;
  const atBuy = computeDeal({ ...base, buy: ask || maxBuy });
  const res = { costs, maxBuy, profitAtAsk: ask ? atBuy.afterOverhead : undefined, gapToAsk: ask ? Math.round(ask - maxBuy) : undefined };
  const d = state.d;
  const vals = d ? fourValues(d.value, insp ? insp.total : null) : fourValues({ estimate: 0, low: 0, high: 0, floor: 0 });
  const scen = sale > 0 ? scenarios({ ...base, buy: ask || maxBuy }, vals) : [];
  const parts = sale > 0 ? [
    { k: "buy", label: "קנייה", v: res.maxBuy },
    { k: "cost", label: "הכנה", v: res.costs },
    ...(atBuy.timeCosts + tv("overhead") > 0 ? [{ k: "time", label: "זמן ותקורה", v: atBuy.timeCosts + tv("overhead") }] : []),
    { k: "profit", label: "רווח", v: Math.max(0, atBuy.afterOverhead) },
  ] : [];

  return (
    <div className="flip">
      {!listingId && (
        <form className="calc__form flip__form" onSubmit={(e) => { e.preventDefault(); run({ car: { make: f.make, model: f.model, year: n(f.year), km: n(f.km) || undefined, hand: n(f.hand) || undefined, ownership: f.ownership, accidents: f.accidents } }); }}>
          <div className="calc__row">
            <label className="field"><span>יצרן</span>
              <select required value={f.make} onChange={(e) => set({ make: e.target.value, model: "" })}>
                <option value="">בחרו יצרן</option>
                {makes.map((m) => <option key={m} value={m}>{makeHe(m)}</option>)}
              </select>
            </label>
            <label className="field"><span>דגם</span>
              <select required value={f.model} onChange={(e) => set({ model: e.target.value })} disabled={!f.make}>
                <option value="">{f.make ? "בחרו דגם" : "קודם יצרן"}</option>
                {(index[f.make] ?? []).map((m) => <option key={m} value={m}>{m}</option>)}
              </select>
            </label>
            <label className="field"><span>שנה</span>
              <select required value={f.year} onChange={(e) => set({ year: e.target.value })}>
                <option value="">שנה</option>
                {YEARS.map((y) => <option key={y} value={y}>{y}</option>)}
              </select>
            </label>
            <label className="field"><span>ק״מ</span><input inputMode="numeric" value={f.km} onChange={(e) => set({ km: numFmt(n(e.target.value)) })} placeholder="למשל 120,000" /></label>
            <label className="field"><span>יד</span>
              <select value={f.hand} onChange={(e) => set({ hand: e.target.value })}>{[1, 2, 3, 4, 5, 6].map((h) => <option key={h} value={h}>{h}</option>)}</select>
            </label>
            <label className="field"><span>בעלות קודמת</span>
              <select value={f.ownership} onChange={(e) => set({ ownership: e.target.value })}>
                <option value="private">פרטית</option><option value="leasing">ליסינג</option><option value="company">חברה</option><option value="rental">השכרה</option>
              </select>
            </label>
            <label className="field"><span>תאונות</span>
              <select value={f.accidents} onChange={(e) => set({ accidents: e.target.value })}>
                <option value="none">ללא</option><option value="minor">קלה</option><option value="major">משמעותית</option>
              </select>
            </label>
            <button className="btn btn--primary" disabled={state.kind === "busy"}>{state.kind === "busy" ? "מחשב…" : "חישוב"}</button>
          </div>
        </form>
      )}

      {!d && state.kind !== "busy" && market && <MarketOverview m={market} />}

      {state.kind === "busy" && listingId && <div className="skeleton" style={{ height: 220 }} />}
      {state.kind === "err" && <p className="form-msg form-msg--err" role="alert">{state.msg}</p>}

      {d && (
        <div className="flip__body" aria-live="polite">
          {d.listing && (
            <div className="flip__car">
              {d.listing.imageUrl && <img src={d.listing.imageUrl} alt="" decoding="async" width={160} height={120} />}
              <div>
                <h2>{makeHe(d.listing.make)} {d.listing.model} {d.listing.year}</h2>
                <p>{kmFmt(d.listing.km)}{d.listing.hand ? ` · יד ${d.listing.hand}` : ""}{d.listing.city ? ` · ${d.listing.city}` : ""}</p>
                <p>מחיר מבוקש: <b className="num">{ils(d.listing.price)}</b></p>
                <div className="flip__links">
                  {d.listing.sample
                    ? <span className="muted">מודעת דוגמה לחשבון ההדגמה{d.listing.photoCredit && <> · <a href={d.listing.photoCredit} target="_blank" rel="noreferrer" className="textlink">צילום: ויקישיתוף</a></>}</span>
                    : <Link href={`/car/${d.listing.id}`} className="textlink">לעמוד הרכב</Link>}
                  {d.listing.sourceUrl && <a href={d.listing.sourceUrl} target="_blank" rel="noreferrer" className="textlink">למודעה המקורית</a>}
                </div>
              </div>
            </div>
          )}

          {(() => {
            const floor = d.value.floor;
            const noRoom = floor >= res.maxBuy; // even the cheapest believable price leaves less than the target profit
            const suspicious = ask > 0 && ask < floor;
            return (
              <div className={`flip__verdict ${ask ? (suspicious ? "is-warn" : res.gapToAsk! <= 0 ? "is-good" : "is-bad") : ""}`}>
                <span>טווח קנייה</span>
                <div className="flip__range">
                  {!noRoom && <><div><small>מינימום סביר</small><strong className="num">{ils(floor)}</strong></div><i aria-hidden>←</i></>}
                  <div><small>מקסימום</small><strong className="num">{ils(res.maxBuy)}</strong></div>
                </div>
                <p>
                  {noRoom
                    ? <>גם במחיר הנמוך הסביר בשוק (<b className="num">{ils(floor)}</b>) לא נשאר הרווח שביקשתם. כדאי להוריד את יעד הרווח, לבדוק את מחיר המכירה או לוותר.</>
                    : <>מתחת ל־<b className="num">{ils(floor)}</b> המחיר כבר חשוד: כך מוצעים רק רכבים עם תקלה, תאונה או מודעה לא אמינה. מעל <b className="num">{ils(res.maxBuy)}</b> לא נשאר רווח של <b className="num">{ils(profit)}</b> אחרי הכנה של <b className="num">{ils(res.costs)}</b>{atBuy.timeCosts + tv("overhead") > 0 && <>, עלויות זמן ותקורה של <b className="num">{ils(atBuy.timeCosts + tv("overhead"))}</b></>} ומכירה ב־<b className="num">{ils(sale)}</b>.</>}
                </p>
                {ask > 0 && (suspicious
                  ? <p className="flip__ask">⚠ מחיר חשוד: {ils(ask)} נמוך מהמחיר הסביר בשוק. לבדוק היטב לפני קנייה (בדיקה במכון, היסטוריית טיפולים ותאונות).</p>
                  : res.gapToAsk! <= 0
                  ? <p className="flip__ask">✓ במחיר המבוקש ({ils(ask)}) נשאר רווח של <b className="num">{ils(res.profitAtAsk!)}</b>. העסקה עומדת ביעד.</p>
                  : <p className="flip__ask">המוכר מבקש {ils(ask)}, כלומר <b className="num">{ils(res.gapToAsk!)}</b> מעל המקסימום. במחיר הזה הרווח יהיה {ils(res.profitAtAsk!)}. נסו להוריד או לוותר.</p>)}
              </div>
            );
          })()}

          {parts.length > 0 && (
            <div className="flip__bar" aria-hidden>
              {parts.map((p) => <span key={p.k} className={`flip__seg flip__seg--${p.k}`} style={{ flexGrow: Math.max(1, p.v) }}><b>{p.label}</b> {ils(p.v)}</span>)}
            </div>
          )}

          {d.value.basis === "pricelist" && d.value.newPrice && (
            <section className="flip__box flip__market">
              <h3>לפי מחירון</h3>
              <p className="muted">אין כרגע מספיק רכבים דומים למכירה, אז השווי מחושב ממחירון משרד התחבורה: הדגם עלה <b className="num">{ils(d.value.newPrice)}</b> כחדש ({d.value.newPriceYear}), ומזה יורדים גיל, קילומטראז׳ ויד לפי ירידת הערך שנמדדת בשוק. שווי שוק <b className="num">{ils(d.value.estimate)}</b> · טווח {ils(d.value.low)}–{ils(d.value.high)}. אומדן בלבד, כדאי לבדוק מול מכירות בפועל.</p>
            </section>
          )}

          {d.points.length >= 3 && (
            <section className="flip__box flip__market">
              <h3>איפה הרכב עומד בשוק</h3>
              <p className="muted">{d.value.comparables} רכבים דומים שמוצעים עכשיו · שווי שוק <b className="num">{ils(d.value.estimate)}</b> · טווח מחירים רגיל {ils(d.value.low)}–{ils(d.value.high)}</p>
              <ValueChart points={d.points} mine={{ price: ask || sale, km: d.listing?.km || d.car.km, year: d.car.year }} low={d.value.low} high={d.value.high} />
            </section>
          )}

          <div className="flip__grid">
            <section className="flip__box">
              <h3>מחיר מכירה צפוי</h3>
              <label className="field"><span>תמכרו ב־ (₪)</span><input inputMode="numeric" value={numFmt(sale)} onChange={(e) => setSale(n(e.target.value))} /></label>
              <p className="muted">הצענו מחיר מושך, מעט מתחת לשווי השוק ({ils(d.value.estimate)}), כדי שהרכב יימכר מהר. אפשר לבחור אחד מהשווים:</p>
              <div className="vals" role="group" aria-label="ארבעה ערכים לרכב">
                {([["quick", "מכירה מהירה"], ["normal", "שווי תקין"], ["improved", "אחרי השבחה"], ["current", "שווי נוכחי"]] as const).map(([k, label]) => {
                  const v = vals[k];
                  return (
                    <button type="button" key={k} className={`vals__item ${v !== null && sale === v ? "on" : ""}`} disabled={v === null} onClick={() => v !== null && setSale(v)} title={vals.notes[k]}>
                      <small>{label}</small><b className="num">{v !== null ? ils(v) : "—"}</b>
                    </button>
                  );
                })}
              </div>
              <p className="muted small">{vals.notes.current}. כל הערכים מבוססים על מחירים מבוקשים בשוק, לא על מחירי מכירה מאומתים.</p>
              {d.value.adjustments.length > 0 && <p className="muted">כולל: {d.value.adjustments.map((a) => `${a.label} (${a.pct > 0 ? "+" : ""}${a.pct}%)`).join(" · ")}</p>}
              {d.sellIn ? <div className="flip__sell"><SellIndex input={d.sellIn} sample={d.listing?.sample} open /></div> : (
                <div className={`flip__speed flip__speed--${d.liquidity.speed}`}>
                  <b>{SPEED_HE[d.liquidity.speed]}</b>
                  <span>{d.liquidity.supply} רכבים דומים בשוק</span>
                </div>
              )}
              {d.listing && (
                <label className="field"><span>מחיר שתשלמו בפועל (₪)</span><input inputMode="numeric" value={numFmt(ask)} onChange={(e) => setAsk(n(e.target.value))} /></label>
              )}
              <h3>רווח שאתם רוצים</h3>
              <label className="field"><span>יעד רווח אחרי תקורה (₪)</span><input inputMode="numeric" value={numFmt(profit)} onChange={(e) => setProfit(n(e.target.value))} /></label>
              {biz?.target_profit ? <p className={`src ${profit !== biz.target_profit ? "is-changed" : ""}`}>{profit === biz.target_profit ? "ברירת מחדל מהעסק" : <>שונה לעסקה זו · <button type="button" className="textlink" onClick={() => setProfit(biz.target_profit!)}>חזרה ל־{ils(biz.target_profit)}</button></>}</p> : null}
              <div className="chip-set">
                {[3000, 5000, 8000].map((v) => <button type="button" key={v} className={`chip ${profit === v ? "on" : ""}`} onClick={() => setProfit(v)}>{ils(v)}</button>)}
                {[8, 12].map((p) => { const v = Math.round((sale * p) / 100 / 100) * 100; return <button type="button" key={p} className={`chip ${profit === v ? "on" : ""}`} onClick={() => setProfit(v)}>{p}%</button>; })}
              </div>
            </section>

            <section className="flip__box">
              <h3>עלויות הכנה</h3>
              <p className="muted">סמנו מה הרכב צריך. המחירים הם הערכה; עדכנו לפי המוסך שלכם והם יישמרו לפעם הבאה.</p>
              <ul className="flip__costs">
                {rows.map((r, i) => (
                  <li key={r.key} className={r.on ? "on" : ""}>
                    <label className="check"><input type="checkbox" checked={r.on} onChange={(e) => setRows(rows.map((x, j) => j === i ? { ...x, on: e.target.checked } : x))} /> {r.label}</label>
                    {r.unit && (
                      <select aria-label={`כמות ${r.label}`} value={r.qty} onChange={(e) => setRows(rows.map((x, j) => j === i ? { ...x, qty: Number(e.target.value), on: true } : x))}>
                        {Array.from({ length: r.key === "tires" ? 4 : 8 }, (_, k) => k + 1).map((q) => <option key={q} value={q}>{q} {r.key === "tires" ? "צמיגים" : "חלקים"}</option>)}
                      </select>
                    )}
                    <input aria-label={`מחיר ${r.label}`} inputMode="numeric" value={numFmt(r.amount)} onChange={(e) => { const v = n(e.target.value); setRows(rows.map((x, j) => j === i ? { ...x, amount: v } : x)); saveAmount(r.key, v); }} />
                    <span className="num flip__line">{r.on ? ils(itemTotal(r)) : ""}</span>
                  </li>
                ))}
              </ul>
              {insp && <p className="flip__insp">כולל תיקונים מבדיקת הרכב ({insp.count}): <b className="num">{ils(insp.total)}</b> · <Link href={`/dealer/inspect?car=${insp.carId}`} className="textlink">עריכה</Link>{insp.covers.length > 0 && <small className="muted"> שורות שהתיקונים כבר מכסים כובו, כדי שלא ייספרו פעמיים.</small>}</p>}
              <p className="flip__total">סה״כ הכנה: <b className="num">{ils(res.costs)}</b></p>
              <button type="button" className="btn btn--primary btn--block" onClick={bought} disabled={buying}>{buying ? "מוסיף…" : `✓ קניתי את הרכב ב־${ils(ask || res.maxBuy)}, להוסיף למלאי`}</button>
              <p className="muted small">רכב יקר או דגם עם תקלה ידועה? שווה לשלם על בדיקה במכון או לקחת מכונאי. בדרך כלל זה מוריד מהמחיר יותר ממה שזה עולה.</p>
            </section>
          </div>

          <section className="flip__box flip__time">
            <h3>זמן ותקורה</h3>
            <p className="muted">כל יום שהרכב עומד עולה כסף. הערכים באים מ<Link href="/dealer/business" className="textlink">הגדרות העסק</Link>, ואפשר לשנות אותם לעסקה הזו בלבד.</p>
            <div className="flip__timegrid">
              {TIME_FIELDS.map(({ k, label, unit, pct }) => {
                const changed = k in ov, src = defaults[k].src;
                const shown = pct ? +(tv(k) * 100).toFixed(2) : tv(k);
                return (
                  <label key={k} className="field">
                    <span>{label}</span>
                    <span className="flip__unit"><input placeholder="0" inputMode={pct ? "decimal" : "numeric"} value={pct ? String(shown) : numFmt(shown)} onChange={(e) => { const x = pct ? parseFloat(e.target.value.replace(/[^\d.]/g, "")) : n(e.target.value); setOv({ ...ov, [k]: pct ? (Number.isFinite(x) ? Math.min(x, 100) / 100 : 0) : x }); }} /><em>{unit}</em></span>
                    <small className={`src ${changed ? "is-changed" : ""}`}>{changed ? <>שונה לעסקה זו · <button type="button" className="textlink" onClick={() => { const o = { ...ov }; delete o[k]; setOv(o); }}>איפוס</button></> : src === "biz" ? "ברירת מחדל מהעסק" : k === "overhead" ? "לא הוגדרו הוצאות קבועות" : "ברירת מחדל של המערכת"}</small>
                  </label>
                );
              })}
            </div>
            <dl className="flip__sum">
              <div><dt>מימון ({tv("days")} ימים)</dt><dd className="num">{ils(atBuy.finance)}</dd></div>
              <div><dt>החזקה</dt><dd className="num">{ils(atBuy.holding)}</dd></div>
              <div><dt>רווח ישיר (לפני תקורה)</dt><dd className={`num ${atBuy.direct < 0 ? "neg" : ""}`}>{ils(atBuy.direct)}</dd></div>
              <div><dt>רווח אחרי תקורה</dt><dd className={`num ${atBuy.afterOverhead < 0 ? "neg" : ""}`}><b>{ils(atBuy.afterOverhead)}</b></dd></div>
            </dl>
            <p className="muted small">בקנייה ב־{ils(ask || res.maxBuy)}. כל הרווחים לפני מס. התקורה היא הצעה לחלוקת ההוצאות הקבועות, לא נתון חשבונאי.</p>
          </section>

          {scen.length > 0 && (
            <section className="flip__box flip__scen">
              <h3>שלושה תרחישים</h3>
              <div className="table-scroll">
                <table className="scen">
                  <thead><tr><th scope="col"></th>{scen.map((x) => <th key={x.key} scope="col" className={`scen--${x.key}`}>{SCENARIO_HE[x.key]}</th>)}</tr></thead>
                  <tbody>
                    <tr><th scope="row">קנייה</th>{scen.map((x) => <td key={x.key} className="num">{ils(x.buy)}</td>)}</tr>
                    <tr><th scope="row">הכנה ותיקונים</th>{scen.map((x) => <td key={x.key} className="num">{ils(x.prep)}</td>)}</tr>
                    <tr><th scope="row">ימים עד מכירה</th>{scen.map((x) => <td key={x.key} className="num">{x.days}</td>)}</tr>
                    <tr><th scope="row">מימון והחזקה</th>{scen.map((x) => <td key={x.key} className="num">{ils(x.timeCosts)}</td>)}</tr>
                    <tr><th scope="row">תקורה</th>{scen.map((x) => <td key={x.key} className="num">{ils(x.overhead)}</td>)}</tr>
                    <tr><th scope="row">מכירה</th>{scen.map((x) => <td key={x.key} className="num">{ils(x.sale)}</td>)}</tr>
                    <tr className="scen__total"><th scope="row">רווח לפני מס</th>{scen.map((x) => <td key={x.key} className={`num ${x.afterOverhead < 0 ? "neg" : ""}`}>{ils(x.afterOverhead)}</td>)}</tr>
                  </tbody>
                </table>
              </div>
              <p className="muted small">פסימי: מכירה במחיר מהיר, פי 1.5 ימים ו־20% יותר הכנה. אופטימי: מכירה אחרי השבחה, 30% פחות ימים ו־10% פחות הכנה. ריאלי: מה שהזנתם.</p>
            </section>
          )}
        </div>
      )}
    </div>
  );
}

type TimeKey = "days" | "rate" | "daily" | "overhead";
const TIME_FIELDS: { k: TimeKey; label: string; unit: string; pct?: boolean }[] = [
  { k: "days", label: "ימים עד מכירה", unit: "ימים" },
  { k: "rate", label: "ריבית מימון שנתית", unit: "%", pct: true },
  { k: "daily", label: "עלות החזקה ליום", unit: "₪" },
  { k: "overhead", label: "תקורה לרכב", unit: "₪" },
];

export function MarketOverview({ m }: { m: MarketView }) {
  const top = Math.max(...m.bestMakes.map((x) => x.avgDiscountPct), 1);
  return (
    <div className="flip__overview intel--light">
      <section className="flip__box">
        <h3>מחיר מבוקש מול שווי שוק</h3>
        <p className="muted">ממוצע לפי יצרן, מתוך {m.total.toLocaleString("he-IL")} מודעות שנותחו</p>
        <MarketChart data={m.chart} compact />
      </section>
      <section className="flip__box">
        <h3>היצרנים עם ההזדמנויות הטובות ביותר</h3>
        <p className="muted">פער ממוצע מתחת לשווי השוק</p>
        <ol className="makes-list">
          {m.bestMakes.map((x, i) => (
            <li key={x.make}>
              <span className="rank num">{String(i + 1).padStart(2, "0")}</span>
              <span>{makeHe(x.make)}</span>
              <span className="bar"><i style={{ width: `${Math.max(4, (x.avgDiscountPct / top) * 100)}%` }} /></span>
              <span className="val num">{x.avgDiscountPct.toFixed(1)}%</span>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
