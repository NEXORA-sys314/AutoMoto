"use client";
import { useMemo, useState } from "react";
import type { ScoredListing } from "@/lib/types";
import { ils, makeHe } from "@/lib/i18n";
import DealCard from "./DealCard";

interface Result { estimate: number; low: number; high: number; basis: "comparables" | "depreciation"; comparables: number; similar: ScoredListing[] }

const YEARS = Array.from({ length: 25 }, (_, i) => new Date().getFullYear() - i);

export default function ValueCalculator({ index }: { index: Record<string, string[]> }) {
  const makes = useMemo(() => Object.keys(index).sort((a, b) => makeHe(a).localeCompare(makeHe(b), "he")), [index]);
  const [f, setF] = useState({ make: "", model: "", year: "", km: "", hand: "1" });
  const [state, setState] = useState<{ kind: "idle" | "busy" | "ok" | "err"; msg?: string; r?: Result }>({ kind: "idle" });
  const models = f.make ? index[f.make] ?? [] : [];
  const n = (v: string) => { const x = parseInt(v.replace(/[^\d]/g, ""), 10); return Number.isFinite(x) ? x : undefined; };

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setState({ kind: "busy" });
    const res = await fetch("/api/estimate", { method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ make: f.make, model: f.model, year: n(f.year), km: n(f.km), hand: n(f.hand) }) });
    const data = await res.json();
    if (!res.ok) return setState({ kind: "err", msg: data.error });
    setState({ kind: "ok", r: data });
  }

  const r = state.r;
  return (
    <div className="calc">
      <form className="calc__form" onSubmit={submit}>
        <label className="field"><span>יצרן</span>
          <select required value={f.make} onChange={(e) => setF({ ...f, make: e.target.value, model: "" })}>
            <option value="">בחרו יצרן</option>
            {makes.map((m) => <option key={m} value={m}>{makeHe(m)}</option>)}
          </select>
        </label>
        <label className="field"><span>דגם</span>
          <select required value={f.model} onChange={(e) => setF({ ...f, model: e.target.value })} disabled={!f.make}>
            <option value="">{f.make ? "בחרו דגם" : "קודם יצרן"}</option>
            {models.map((m) => <option key={m} value={m}>{m}</option>)}
          </select>
        </label>
        <label className="field"><span>שנת ייצור</span>
          <select required value={f.year} onChange={(e) => setF({ ...f, year: e.target.value })}>
            <option value="">בחרו שנה</option>
            {YEARS.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
        </label>
        <label className="field"><span>קילומטראז׳</span>
          <input inputMode="numeric" placeholder="לדוגמה 85,000" value={f.km} onChange={(e) => setF({ ...f, km: e.target.value.replace(/[^\d]/g, "") })} />
        </label>
        <label className="field"><span>יד</span>
          <select value={f.hand} onChange={(e) => setF({ ...f, hand: e.target.value })}>
            {[1, 2, 3, 4, 5].map((h) => <option key={h} value={h}>יד {h}</option>)}
          </select>
        </label>
        <button className="btn btn--primary calc__go" disabled={state.kind === "busy"}>{state.kind === "busy" ? "מחשב…" : "חשבו את שווי הרכב"}</button>
      </form>

      {state.kind === "err" && <p className="form-msg form-msg--err" role="alert">{state.msg}</p>}

      {r && state.kind === "ok" && (
        <div className="calc__result" role="status">
          <div className="calc__value">
            <span className="calc__label">שווי שוק מוערך</span>
            <strong className="num">{ils(r.estimate)}</strong>
            <span className="calc__range">טווח סביר: <span className="num">{ils(r.low)}</span> עד <span className="num">{ils(r.high)}</span></span>
          </div>
          <ul className="calc__tips">
            <li><b>למכירה מהירה</b> כדאי לבקש סביב <span className="num">{ils(r.low)}</span>.</li>
            <li><b>אם אין לחץ</b> אפשר לפרסם עד <span className="num">{ils(r.high)}</span> ולהשאיר מקום למשא ומתן.</li>
            <li className="calc__basis">{r.basis === "comparables" ? `מבוסס על ${r.comparables} רכבים דומים שמוצעים כרגע למכירה, מותאם לשנה, לקילומטראז׳ וליד.` : "אין מספיק רכבים דומים כרגע, ולכן החישוב מבוסס על מודל ירידת ערך לדגם."} אומדן בלבד.</li>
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
