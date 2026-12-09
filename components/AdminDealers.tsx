"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

interface D {
  user_id: string; business_name: string; business_id: string; contact_name: string; phone: string; city: string; email?: string;
  status: string; note?: string; created_at: string; decided_at?: string;
}
const KEY = "automoto:admin";

/** Owner review of dealer applications: check the business number, then approve or reject. */
export default function AdminDealers() {
  const [pw, setPw] = useState("");
  const [authed, setAuthed] = useState(false);
  const [status, setStatus] = useState("pending");
  const [items, setItems] = useState<D[] | null>(null);
  const [err, setErr] = useState("");

  const load = useCallback(async (password: string, st: string) => {
    setErr("");
    const res = await fetch("/api/admin/dealers", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ password, status: st }) });
    const data = await res.json();
    if (!res.ok) { setErr(data.error); setAuthed(false); try { sessionStorage.removeItem(KEY); } catch {} return; }
    setAuthed(true); setItems(data.dealers);
    try { sessionStorage.setItem(KEY, password); } catch {}
  }, []);
  useEffect(() => { try { const p = sessionStorage.getItem(KEY); if (p) { setPw(p); load(p, "pending"); } } catch {} }, [load]);

  async function decide(userId: string, st: "approved" | "rejected") {
    const note = st === "rejected" ? prompt("סיבת הדחייה (הסוחר יראה אותה)") ?? "" : "";
    const res = await fetch("/api/admin/dealers/decide", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ password: pw, userId, status: st, note }) });
    if (!res.ok) return alert((await res.json()).error);
    load(pw, status);
  }

  if (!authed) {
    return (
      <div className="container admin">
        <form className="admin__login" onSubmit={(e) => { e.preventDefault(); load(pw, status); }}>
          <h1>אישור סוחרים</h1>
          <label className="field"><span>סיסמת ניהול</span><input type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="current-password" /></label>
          <button className="btn btn--primary">כניסה</button>
          {err && <p className="form-msg form-msg--err">{err}</p>}
        </form>
      </div>
    );
  }
  return (
    <div className="container admin">
      <AdminTabs active="dealers" />
      <div className="admin__bar">
        <h1>בקשות סוחרים</h1>
        <div className="chip-set">
          {[["pending", "ממתינים"], ["approved", "אושרו"], ["rejected", "נדחו"]].map(([k, v]) => (
            <button key={k} className={`chip ${status === k ? "on" : ""}`} onClick={() => { setStatus(k); load(pw, k); }}>{v}</button>
          ))}
        </div>
      </div>
      <p className="muted">לפני אישור כדאי לבדוק את מספר העוסק / ח.פ. ברשם החברות או במאגר העוסקים ולהתקשר לטלפון.</p>
      {items?.length === 0 && <p className="muted">אין בקשות ברשימה הזו.</p>}
      {items?.map((d) => (
        <article key={d.user_id} className="admin__card">
          <div className="admin__head">
            <div>
              <h2>{d.business_name} · {d.city}</h2>
              <p>
                מספר עוסק / ח.פ. <b className="num" dir="ltr">{d.business_id}</b> · {d.contact_name} · <a href={`tel:${d.phone}`} dir="ltr">{d.phone}</a>
                {d.email ? <> · <span dir="ltr">{d.email}</span></> : null} · {new Date(d.created_at).toLocaleString("he-IL")}
              </p>
              {d.note === "auto" ? <p className="muted">נפתח אוטומטית. מספר העוסק עוד לא נבדק, ולכן אין תג ״סוחר מאומת״ במודעות.</p> : d.note && <p className="muted">הערה: {d.note}</p>}
            </div>
            <div className="admin__actions">
              {(d.status !== "approved" || d.note === "auto") && <button className="btn btn--primary" onClick={() => decide(d.user_id, "approved")}>{d.note === "auto" ? "סימון כמאומת" : "אישור"}</button>}
              {d.status !== "rejected" && <button className="btn btn--ghost" onClick={() => decide(d.user_id, "rejected")}>{d.status === "approved" ? "ביטול אישור" : "דחייה"}</button>}
            </div>
          </div>
        </article>
      ))}
    </div>
  );
}

export function AdminTabs({ active }: { active: "sell" | "dealers" }) {
  return (
    <nav className="chip-set admin__tabs" aria-label="ניהול">
      <Link href="/admin/sell" className={`chip ${active === "sell" ? "on" : ""}`}>מודעות מוכרים</Link>
      <Link href="/admin/dealers" className={`chip ${active === "dealers" ? "on" : ""}`}>סוחרים</Link>
    </nav>
  );
}
