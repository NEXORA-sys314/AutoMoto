"use client";
import { useState } from "react";

/** On a verified dealer's listing: the buyer leaves a name and phone, and it lands in the dealer's leads. */
export default function LeadForm({ listingId, carName, dealerName }: { listingId: string; carName: string; dealerName: string }) {
  const [f, setF] = useState({ name: "", phone: "", message: `היי, אשמח לפרטים על ה${carName}.`, website: "" });
  const [state, setState] = useState<{ kind: "idle" | "busy" | "ok" | "err"; msg?: string }>({ kind: "idle" });
  if (state.kind === "ok") return <div className="lead-form lead-form--ok" role="status">✓ הפרטים נשלחו ל{dealerName}. הם יחזרו אליכם בהקדם.</div>;
  return (
    <form className="lead-form" onSubmit={async (e) => {
      e.preventDefault();
      setState({ kind: "busy" });
      const res = await fetch("/api/leads", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ listingId, ...f }) });
      const d = await res.json().catch(() => ({}));
      setState(res.ok ? { kind: "ok" } : { kind: "err", msg: d.error ?? "השליחה נכשלה" });
    }}>
      <strong>השאירו פרטים ו{dealerName} יחזרו אליכם</strong>
      <div className="field-pair">
        <label className="field"><span>שם</span><input required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} autoComplete="name" /></label>
        <label className="field"><span>טלפון</span><input required type="tel" dir="ltr" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} autoComplete="tel" /></label>
      </div>
      <label className="field"><span>הודעה</span><input value={f.message} onChange={(e) => setF({ ...f, message: e.target.value })} /></label>
      <input className="sr-only" tabIndex={-1} autoComplete="off" aria-hidden value={f.website} onChange={(e) => setF({ ...f, website: e.target.value })} name="website" />
      {state.kind === "err" && <p className="form-msg form-msg--err" role="alert">{state.msg}</p>}
      <button className="btn btn--primary btn--block" disabled={state.kind === "busy"}>{state.kind === "busy" ? "שולח…" : "שליחה"}</button>
    </form>
  );
}
