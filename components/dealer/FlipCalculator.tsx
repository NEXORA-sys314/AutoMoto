"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { COST_PRESETS, SPEED_HE, computeFlip, defaultProfit, itemTotal, type CostItem, type Liquidity } from "@/lib/flip";
import { ils, kmFmt, makeHe } from "@/lib/i18n";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabaseBrowser";
import { newTaskId } from "@/lib/dealerTypes";
import { dealerFetch } from "./useDealer";

interface FlipData {
  listing: null | { id: string; title: string; make: string; model: string; year: number; km: number; hand?: number; price: number; city?: string; imageUrl?: string; sourceUrl?: string; testValidUntil?: string };
  car: { make: string; model: string; year: number; km?: number; hand?: number };
  value: { estimate: number; low: number; high: number; recommended: number; comparables: number; basis: string; adjustments: { label: string; pct: number }[] };
  liquidity: Liquidity;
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

export default function FlipCalculator({ index, listingId }: { index: Record<string, string[]>; listingId?: string }) {
  const makes = useMemo(() => Object.keys(index).sort((a, b) => makeHe(a).localeCompare(makeHe(b), "he")), [index]);
  const [f, setF] = useState({ make: "", model: "", year: "", km: "", hand: "2", ownership: "private", accidents: "none" });
  const [state, setState] = useState<{ kind: "idle" | "busy" | "ok" | "err"; msg?: string; d?: FlipData }>({ kind: listingId ? "busy" : "idle" });
  const [rows, setRows] = useState<Row[]>(COST_PRESETS.map((c) => ({ ...c, on: false })));
  const [sale, setSale] = useState(0);
  const [profit, setProfit] = useState(0);
  const [ask, setAsk] = useState(0);
  const set = (p: Partial<typeof f>) => setF({ ...f, ...p });
  const router = useRouter();
  const [buying, setBuying] = useState(false);

  useEffect(() => { setRows(loadRows()); }, []);

  // "I bought it": the car goes into the inventory with the price paid, the planned sale and the prep tasks.
  async function bought() {
    const d = state.d;
    if (!d) return;
    setBuying(true);
    const { data, error } = await supabase()!.from("automoto_dealer_cars").insert({
      listing_id: d.listing?.id ?? null, make: d.car.make, model: d.car.model, year: d.car.year,
      km: d.listing?.km || d.car.km || null, hand: d.listing?.hand ?? d.car.hand ?? null, city: d.listing?.city ?? null,
      bought_price: ask || res.maxBuy, target_price: sale, planned_profit: profit, status: "prep",
      tasks: items.map((c) => ({ id: newTaskId(), key: c.key, label: c.unit && (c.qty ?? 1) > 1 ? `${c.label} (${c.qty})` : c.label, cost: itemTotal(c), done: false })),
    }).select("id").single();
    setBuying(false);
    if (error) return setState({ ...state, kind: "err", msg: "ההוספה למלאי נכשלה" });
    router.push(`/dealer/inventory?car=${data.id}`);
  }
  const saveAmount = (key: string, amount: number) => {
    try { const s = JSON.parse(localStorage.getItem(COSTS_KEY) ?? "{}"); s[key] = amount; localStorage.setItem(COSTS_KEY, JSON.stringify(s)); } catch {}
  };

  function apply(d: FlipData) {
    setState({ kind: "ok", d });
    setSale(d.value.recommended);
    setProfit(defaultProfit(d.value.recommended));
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

  const items = rows.filter((r) => r.on);
  const res = computeFlip(sale, items, profit, ask || undefined);
  const d = state.d;
  const parts = sale > 0 ? [
    { k: "buy", label: "קנייה", v: res.maxBuy },
    { k: "cost", label: "הכנה", v: res.costs },
    { k: "profit", label: "רווח", v: Math.max(0, sale - res.maxBuy - res.costs) },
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

      {state.kind === "busy" && listingId && <div className="skeleton" style={{ height: 220 }} />}
      {state.kind === "err" && <p className="form-msg form-msg--err" role="alert">{state.msg}</p>}

      {d && (
        <div className="flip__body">
          {d.listing && (
            <div className="flip__car">
              {d.listing.imageUrl && <img src={d.listing.imageUrl} alt="" />}
              <div>
                <h2>{makeHe(d.listing.make)} {d.listing.model} {d.listing.year}</h2>
                <p>{kmFmt(d.listing.km)}{d.listing.hand ? ` · יד ${d.listing.hand}` : ""}{d.listing.city ? ` · ${d.listing.city}` : ""}</p>
                <p>מחיר מבוקש: <b className="num">{ils(d.listing.price)}</b></p>
                <div className="flip__links">
                  <Link href={`/car/${d.listing.id}`} className="textlink">לעמוד הרכב</Link>
                  {d.listing.sourceUrl && <a href={d.listing.sourceUrl} target="_blank" rel="noreferrer" className="textlink">למודעה המקורית</a>}
                </div>
              </div>
            </div>
          )}

          <div className={`flip__verdict ${ask ? (res.gapToAsk! <= 0 ? "is-good" : "is-bad") : ""}`}>
            <span>מחיר קנייה מקסימלי</span>
            <strong className="num">{ils(res.maxBuy)}</strong>
            <p>כדי להשאיר רווח של <b className="num">{ils(profit)}</b> אחרי הוצאות הכנה של <b className="num">{ils(res.costs)}</b>, במכירה ב־<b className="num">{ils(sale)}</b>.</p>
            {ask > 0 && (res.gapToAsk! <= 0
              ? <p className="flip__ask">✓ במחיר המבוקש ({ils(ask)}) נשאר רווח של <b className="num">{ils(res.profitAtAsk!)}</b>. העסקה עומדת ביעד.</p>
              : <p className="flip__ask">המוכר מבקש {ils(ask)}, כלומר <b className="num">{ils(res.gapToAsk!)}</b> מעל המקסימום. במחיר הזה הרווח יהיה {ils(res.profitAtAsk!)}. נסו להוריד או לוותר.</p>)}
          </div>

          {parts.length > 0 && (
            <div className="flip__bar" aria-hidden>
              {parts.map((p) => <span key={p.k} className={`flip__seg flip__seg--${p.k}`} style={{ flexGrow: Math.max(1, p.v) }}><b>{p.label}</b> {ils(p.v)}</span>)}
            </div>
          )}

          <div className="flip__grid">
            <section className="flip__box">
              <h3>מחיר מכירה צפוי</h3>
              <label className="field"><span>תמכרו ב־ (₪)</span><input inputMode="numeric" value={numFmt(sale)} onChange={(e) => setSale(n(e.target.value))} /></label>
              <p className="muted">שווי שוק <b className="num">{ils(d.value.estimate)}</b> · טווח {ils(d.value.low)}–{ils(d.value.high)} · לפי {d.value.comparables} רכבים דומים. הצענו מחיר מושך מעט מתחת לשווי.</p>
              {d.value.adjustments.length > 0 && <p className="muted">כולל: {d.value.adjustments.map((a) => `${a.label} (${a.pct > 0 ? "+" : ""}${a.pct}%)`).join(" · ")}</p>}
              <div className={`flip__speed flip__speed--${d.liquidity.speed}`}>
                <b>{SPEED_HE[d.liquidity.speed]}</b>
                <span>{d.liquidity.supply} רכבים דומים בשוק{d.liquidity.medianDaysListed !== null ? ` · מודעה דומה באוויר בממוצע ${d.liquidity.medianDaysListed} ימים` : ""}</span>
              </div>
              {d.listing && (
                <label className="field"><span>מחיר שתשלמו בפועל (₪)</span><input inputMode="numeric" value={numFmt(ask)} onChange={(e) => setAsk(n(e.target.value))} /></label>
              )}
              <h3>רווח שאתם רוצים</h3>
              <label className="field"><span>יעד רווח (₪)</span><input inputMode="numeric" value={numFmt(profit)} onChange={(e) => setProfit(n(e.target.value))} /></label>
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
              <p className="flip__total">סה״כ הכנה: <b className="num">{ils(res.costs)}</b></p>
              <button type="button" className="btn btn--primary btn--block" onClick={bought} disabled={buying}>{buying ? "מוסיף…" : `✓ קניתי את הרכב ב־${ils(ask || res.maxBuy)}, להוסיף למלאי`}</button>
              <p className="muted small">רכב יקר או דגם עם תקלה ידועה? שווה לשלם על בדיקה במכון או לקחת מכונאי. בדרך כלל זה מוריד מהמחיר יותר ממה שזה עולה.</p>
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
