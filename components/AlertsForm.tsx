"use client";
import { useMemo, useState } from "react";
import { CATALOG } from "@/lib/data/catalog";
import { makeHe } from "@/lib/i18n";
import { Bell } from "./Icons";

export default function AlertsForm() {
  const [f, setF] = useState({ email: "", make: "", model: "", maxPrice: "" });
  const [state, setState] = useState<{ kind: "idle" | "busy" | "ok" | "err"; msg?: string }>({ kind: "idle" });
  const makes = useMemo(() => [...new Set(CATALOG.map((c) => c.make))], []);
  const models = CATALOG.filter((c) => c.make === f.make).map((c) => c.model);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setState({ kind: "busy" });
    try {
      const res = await fetch("/api/alerts", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(f) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setState({ kind: "ok", msg: `מעולה! נעדכן אותך כשתעלה עסקה מתאימה. כבר עכשיו יש ${data.matchingNow} עסקאות טובות שעונות על ההגדרות.` });
    } catch (err) {
      setState({ kind: "err", msg: err instanceof Error && err.message ? err.message : "משהו השתבש, נסו שוב." });
    }
  }

  return (
    <form className="alerts-form" onSubmit={submit}>
      <div className="row2">
        <label className="field"><span>יצרן</span>
          <select value={f.make} onChange={(e) => setF({ ...f, make: e.target.value, model: "" })}>
            <option value="">כל היצרנים</option>{makes.map((m) => <option key={m} value={m}>{makeHe(m)}</option>)}
          </select>
        </label>
        <label className="field"><span>דגם</span>
          <select value={f.model} onChange={(e) => setF({ ...f, model: e.target.value })} disabled={!f.make}>
            <option value="">כל הדגמים</option>{models.map((m) => <option key={m} value={m}>{m}</option>)}
          </select>
        </label>
      </div>
      <label className="field"><span>תקציב מקסימלי (₪)</span>
        <input inputMode="numeric" placeholder="לדוגמה 120,000" value={f.maxPrice} onChange={(e) => setF({ ...f, maxPrice: e.target.value.replace(/[^\d]/g, "") })} />
      </label>
      <label className="field"><span>אימייל</span>
        <input type="email" required dir="ltr" placeholder="you@example.com" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
      </label>
      <button className="btn btn--primary btn--lg" disabled={state.kind === "busy"}><Bell /> {state.kind === "busy" ? "שומר…" : "הפעילו לי התראה"}</button>
      {state.msg && <p role="status" className={`form-msg ${state.kind === "ok" ? "form-msg--ok" : "form-msg--err"}`}>{state.msg}</p>}
      <p className="fine">ללא ספאם. אפשר לבטל בכל רגע.</p>
    </form>
  );
}
