"use client";
import { useCallback, useEffect, useState } from "react";
import type { Listing } from "@/lib/types";
import type { RegistryCar } from "@/lib/registry";
import { ils, kmFmt, makeHe } from "@/lib/i18n";
import { AdminTabs } from "./AdminDealers";

interface Req {
  id: string; created_at: string; status: string; plate: string; car: Listing; photos: string[]; license_doc: string;
  seller: { fullName: string; idNumber: string; phone: string; email: string; showPhone: boolean };
  registry: RegistryCar | null; flags: string[]; note?: string;
}
const KEY = "automoto:admin";
const FLAG_HE = (f: string) => f === "registry_unavailable" ? "מאגר משרד התחבורה לא היה זמין — לבדוק ידנית" : f === "test_expired" ? "הטסט פג תוקף" : f.startsWith("ownership:") ? `בעלות במשרד התחבורה: ${f.slice(10)}` : f;

/** Owner review: compare the seller's name and ID with the license photo, then approve or reject. */
export default function AdminSell() {
  const [pw, setPw] = useState("");
  const [authed, setAuthed] = useState(false);
  const [status, setStatus] = useState("pending");
  const [items, setItems] = useState<Req[] | null>(null);
  const [err, setErr] = useState("");

  const load = useCallback(async (password: string, st: string) => {
    setErr("");
    const res = await fetch("/api/admin/sell", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ password, status: st }) });
    const data = await res.json();
    if (!res.ok) { setErr(data.error); setAuthed(false); try { sessionStorage.removeItem(KEY); } catch {} return; }
    setAuthed(true); setItems(data.requests);
    try { sessionStorage.setItem(KEY, password); } catch {}
  }, []);
  useEffect(() => { try { const p = sessionStorage.getItem(KEY); if (p) { setPw(p); load(p, "pending"); } } catch {} }, [load]);

  async function decide(id: string, st: "approved" | "rejected") {
    const note = st === "rejected" ? prompt("סיבת הדחייה (לא חובה)") ?? "" : "";
    const res = await fetch("/api/admin/sell/decide", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ password: pw, id, status: st, note }) });
    if (!res.ok) return alert((await res.json()).error);
    load(pw, status);
  }

  if (!authed) {
    return (
      <div className="container admin">
        <form className="admin__login" onSubmit={(e) => { e.preventDefault(); load(pw, status); }}>
          <h1>בדיקת מודעות מוכרים</h1>
          <label className="field"><span>סיסמת ניהול</span><input type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="current-password" /></label>
          <button className="btn btn--primary">כניסה</button>
          {err && <p className="form-msg form-msg--err">{err}</p>}
        </form>
      </div>
    );
  }
  return (
    <div className="container admin">
      <AdminTabs active="sell" />
      <div className="admin__bar">
        <h1>מודעות מוכרים</h1>
        <div className="chip-set">
          {[["pending", "ממתינות"], ["approved", "אושרו"], ["rejected", "נדחו"]].map(([k, v]) => (
            <button key={k} className={`chip ${status === k ? "on" : ""}`} onClick={() => { setStatus(k); load(pw, k); }}>{v}</button>
          ))}
        </div>
      </div>
      {items?.length === 0 && <p className="muted">אין מודעות ברשימה הזו.</p>}
      {items?.map((r) => (
        <article key={r.id} className="admin__card">
          <div className="admin__head">
            <div>
              <h2>{makeHe(r.car.make)} {r.car.model} {r.car.year} · <span className="num">{ils(r.car.price)}</span></h2>
              <p>{kmFmt(r.car.km)} · יד {r.car.hand} · {r.car.city} · מספר רישוי <b className="num" dir="ltr">{r.plate}</b> · {new Date(r.created_at).toLocaleString("he-IL")}</p>
            </div>
            {r.status === "pending" && (
              <div className="admin__actions">
                <button className="btn btn--primary" onClick={() => decide(r.id, "approved")}>אישור ופרסום</button>
                <button className="btn btn--ghost" onClick={() => decide(r.id, "rejected")}>דחייה</button>
              </div>
            )}
            {r.status === "approved" && <a className="btn btn--ghost" href={`/car/${r.car.id}`} target="_blank" rel="noreferrer">למודעה</a>}
          </div>
          {r.flags?.length > 0 && <div className="notice">⚠️ {r.flags.map(FLAG_HE).join(" · ")}</div>}
          <div className="admin__grid">
            <div>
              <h3>פרטי המוכר — להשוות לרישיון</h3>
              <dl className="admin__dl">
                <dt>שם מלא</dt><dd>{r.seller.fullName}</dd>
                <dt>ת.ז.</dt><dd className="num">{r.seller.idNumber}</dd>
                <dt>טלפון</dt><dd className="num" dir="ltr">{r.seller.phone}{r.seller.showPhone ? " (יוצג לקונים)" : " (מוסתר)"}</dd>
                <dt>אימייל</dt><dd dir="ltr">{r.seller.email}</dd>
              </dl>
              <h3>משרד התחבורה</h3>
              {r.registry ? (
                <dl className="admin__dl">
                  <dt>יצרן ודגם</dt><dd>{r.registry.makeHe} {r.registry.model} {r.registry.trim}</dd>
                  <dt>שנה</dt><dd>{r.registry.year}</dd><dt>צבע</dt><dd>{r.registry.color}</dd>
                  <dt>בעלות</dt><dd>{r.registry.ownership}</dd><dt>טסט בתוקף עד</dt><dd>{r.registry.testValidUntil}</dd>
                </dl>
              ) : <p className="muted">לא נבדק</p>}
            </div>
            <div>
              <h3>רישיון הרכב</h3>
              <img className="admin__doc" src={r.license_doc} alt="רישיון רכב" onClick={(e) => e.currentTarget.classList.toggle("is-zoom")} />
            </div>
          </div>
          <div className="admin__photos">{r.photos.map((p) => <img key={p} src={p} alt="" />)}</div>
          {r.car.description && <p className="admin__desc">{r.car.description}</p>}
          {r.note && <p className="muted">הערה: {r.note}</p>}
        </article>
      ))}
    </div>
  );
}
