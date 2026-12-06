"use client";
import { useMemo, useRef, useState } from "react";
import type { ScoredListing } from "@/lib/types";
import { ils, makeHe } from "@/lib/i18n";
import DealCard from "./DealCard";
import ValueChart, { type Point } from "./ValueChart";

interface Result {
  estimate: number; low: number; high: number; basis: "comparables" | "depreciation" | "pricelist"; newPrice?: number; newPriceYear?: number; comparables: number; similar: ScoredListing[];
  recommended: number; cheaperThanPct: number; adjustments: { label: string; pct: number }[]; points: Point[];
}

const YEARS = Array.from({ length: 25 }, (_, i) => new Date().getFullYear() - i);
const COLORS = ["לבן", "כסוף", "אפור", "שחור", "כחול", "אדום", "ירוק", "חום / בז׳", "צהוב / כתום", "אחר"];

export default function ValueCalculator({ index }: { index: Record<string, string[]> }) {
  const makes = useMemo(() => Object.keys(index).sort((a, b) => makeHe(a).localeCompare(makeHe(b), "he")), [index]);
  const [f, setF] = useState({ make: "", model: "", year: "", km: "", hand: "2", color: "", gearbox: "", fuel: "", ownership: "private", accidents: "none", condition: "good" });
  const [state, setState] = useState<{ kind: "idle" | "busy" | "ok" | "err"; msg?: string; r?: Result; asked?: typeof f }>({ kind: "idle" });
  const resultRef = useRef<HTMLDivElement>(null);
  const models = f.make ? index[f.make] ?? [] : [];
  const n = (v: string) => { const x = parseInt(v.replace(/[^\d]/g, ""), 10); return Number.isFinite(x) ? x : undefined; };
  const set = (patch: Partial<typeof f>) => setF({ ...f, ...patch });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setState({ kind: "busy" });
    try {
      const res = await fetch("/api/estimate", { method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({
          make: f.make, model: f.model, year: n(f.year), km: n(f.km), hand: n(f.hand),
          color: f.color || undefined, gearbox: f.gearbox || undefined, fuel: f.fuel || undefined,
          ownership: f.ownership, accidents: f.accidents, condition: f.condition,
        }) });
      const data = await res.json();
      if (!res.ok) return setState({ kind: "err", msg: data.error });
      setState({ kind: "ok", r: data, asked: f });
      requestAnimationFrame(() => resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
    } catch {
      setState({ kind: "err", msg: "משהו השתבש. נסו שוב בעוד רגע." });
    }
  }

  const r = state.r, asked = state.asked;
  // Position of the recommended price on the quick-sale → patient-sale scale.
  const pos = r ? Math.min(100, Math.max(0, ((r.recommended - r.low) / Math.max(1, r.high - r.low)) * 100)) : 0;

  return (
    <div className="calc">
      <form className="calc__form" onSubmit={submit}>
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
              {models.map((m) => <option key={m} value={m}>{m}</option>)}
            </select>
          </label>
          <label className="field"><span>שנת ייצור</span>
            <select required value={f.year} onChange={(e) => set({ year: e.target.value })}>
              <option value="">בחרו שנה</option>
              {YEARS.map((y) => <option key={y} value={y}>{y}</option>)}
            </select>
          </label>
          <label className="field"><span>קילומטראז׳</span>
            <input inputMode="numeric" placeholder="לדוגמה 85,000" value={f.km ? Number(f.km).toLocaleString("he-IL") : ""} onChange={(e) => set({ km: e.target.value.replace(/[^\d]/g, "") })} />
          </label>
          <label className="field"><span>יד</span>
            <select value={f.hand} onChange={(e) => set({ hand: e.target.value })}>
              {[1, 2, 3, 4, 5, 6].map((h) => <option key={h} value={h}>יד {h}</option>)}
            </select>
          </label>
          <label className="field"><span>צבע</span>
            <select value={f.color} onChange={(e) => set({ color: e.target.value })}>
              <option value="">בחרו צבע</option>
              {COLORS.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </label>
        </div>
        <div className="calc__row">
          <label className="field"><span>תיבת הילוכים</span>
            <select value={f.gearbox} onChange={(e) => set({ gearbox: e.target.value })}>
              <option value="">לא משנה</option><option value="automatic">אוטומטית</option><option value="manual">ידנית</option>
            </select>
          </label>
          <label className="field"><span>סוג מנוע</span>
            <select value={f.fuel} onChange={(e) => set({ fuel: e.target.value })}>
              <option value="">לא משנה</option><option value="petrol">בנזין</option><option value="hybrid">היברידי</option>
              <option value="plugin_hybrid">פלאג־אין</option><option value="electric">חשמלי</option><option value="diesel">דיזל</option>
            </select>
          </label>
          <label className="field"><span>בעלות קודמת</span>
            <select value={f.ownership} onChange={(e) => set({ ownership: e.target.value })}>
              <option value="private">פרטית</option><option value="leasing">ליסינג</option><option value="company">חברה</option><option value="rental">השכרה</option>
            </select>
          </label>
          <label className="field"><span>תאונות</span>
            <select value={f.accidents} onChange={(e) => set({ accidents: e.target.value })}>
              <option value="none">ללא תאונות</option><option value="minor">תאונה קלה</option><option value="major">תאונה משמעותית</option>
            </select>
          </label>
          <label className="field"><span>מצב כללי</span>
            <select value={f.condition} onChange={(e) => set({ condition: e.target.value })}>
              <option value="excellent">מצוין</option><option value="good">טוב</option><option value="fair">בינוני, דורש טיפול</option>
            </select>
          </label>
          <button className="btn btn--primary calc__go" disabled={state.kind === "busy"}>{state.kind === "busy" ? "מחשב…" : "כמה אפשר לקבל?"}</button>
        </div>
      </form>

      {state.kind === "err" && <p className="form-msg form-msg--err" role="alert">{state.msg}</p>}

      {r && asked && state.kind === "ok" && (
        <div className="calc__result" role="status" ref={resultRef}>
          <div className="calc__value">
            <span className="calc__label">מחיר פרסום מומלץ ל{makeHe(asked.make)} {asked.model} {asked.year}</span>
            <strong className="num">{ils(r.recommended)}</strong>
            <span className="calc__range">שווי שוק מוערך <span className="num">{ils(r.estimate)}</span> · טווח הוגן <span className="num">{ils(r.low)}</span> עד <span className="num">{ils(r.high)}</span></span>
            {r.cheaperThanPct > 0 && <span className="calc__pitch">במחיר הזה הרכב שלך זול מ־{r.cheaperThanPct}% מהרכבים הדומים שמוצעים עכשיו, ולכן צפוי למשוך פניות.</span>}
            <div className="calc__meter" aria-hidden>
              <div className="calc__meter-bar"><i style={{ insetInlineStart: `${pos}%` }} /></div>
              <div className="calc__meter-labels"><span>מכירה מהירה<br /><b className="num">{ils(r.low)}</b></span><span>בלי לחץ<br /><b className="num">{ils(r.high)}</b></span></div>
            </div>
          </div>

          {r.points.length >= 2 ? (
            <div className="calc__chart">
              <h3>איפה הרכב שלך עומד ביחס לשוק</h3>
              <p>כל נקודה היא רכב דומה שמוצע כרגע למכירה. לחצו על נקודה כדי לראות את המודעה.</p>
              <ValueChart points={r.points} mine={{ price: r.recommended, km: n(asked.km), year: Number(asked.year) }} low={r.low} high={r.high} />
            </div>
          ) : null}

          <ul className="calc__tips">
            {r.adjustments.length > 0 && <li><b>מה השפיע על המחיר:</b> {r.adjustments.map((a) => `${a.label} (${a.pct > 0 ? "+" : ""}${a.pct}%)`).join(" · ")}</li>}
            <li><b>למכירה מהירה</b> פרסמו סביב <span className="num">{ils(r.low)}</span>. <b>אם אין לחץ</b> אפשר להתחיל ב־<span className="num">{ils(r.high)}</span> ולהשאיר מקום למשא ומתן.</li>
            <li className="calc__basis">{r.basis === "comparables" ? `מבוסס על ${r.comparables} רכבים דומים שמוצעים כרגע למכירה, מותאם לשנה, לקילומטראז׳, ליד ולפרטים שהזנתם.`
              : r.basis === "pricelist" && r.newPrice ? `אין כרגע מספיק רכבים דומים למכירה, ולכן החישוב יוצא ממחירון משרד התחבורה (מחיר הדגם כחדש ב־${r.newPriceYear}: ${ils(r.newPrice)}), עם ירידת ערך לפי גיל, קילומטראז׳ ויד כפי שהיא נמדדת בשוק.`
              : "אין מספיק רכבים דומים כרגע, ולכן החישוב מבוסס על מודל ירידת ערך לדגם."} אומדן בלבד.</li>
          </ul>
          {r.similar.length > 0 && (
            <>
              <h3 className="calc__similar-h">רכבים דומים למכירה עכשיו</h3>
              <div className="results-grid">{r.similar.map((s) => <DealCard key={s.listing.id} s={s} />)}</div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
