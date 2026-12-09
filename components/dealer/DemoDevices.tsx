"use client";
import { useState } from "react";
import { supabase } from "@/lib/supabaseBrowser";

/**
 * Demo accounts are created with a random email and password, so on another phone or computer
 * there was nothing to log in with. This shows the account's login details and a link that opens
 * the same demo (same inventory, leads and settings) on any device. Demo accounts only: they hold
 * made-up data, so a login link is acceptable here. Never used for real dealer accounts.
 */
export const DEMO_CRED_KEY = "automoto-demo-login";
export const isDemoEmail = (e: string) => /^demo-[a-z0-9]{4,16}@example\.com$/.test(e);
export const demoLink = (email: string, password: string) =>
  `${window.location.origin}/login?demo_login=${encodeURIComponent(btoa(`${email}:${password}`))}`;

export function rememberDemo(email: string, password: string) {
  try { localStorage.setItem(DEMO_CRED_KEY, JSON.stringify({ email, password })); } catch {}
}

export default function DemoDevices() {
  const [open, setOpen] = useState(false);
  const [cred, setCred] = useState<{ email: string; password: string } | null>(null);
  const [msg, setMsg] = useState("");

  async function show() {
    setOpen(!open); setMsg("");
    if (open || cred) return;
    const sb = supabase();
    const { data } = (await sb?.auth.getUser()) ?? { data: { user: null } };
    const email = data.user?.email ?? "";
    if (!isDemoEmail(email)) return setMsg("זמין רק בחשבון הדמיה.");
    let saved: { email: string; password: string } | null = null;
    try { saved = JSON.parse(localStorage.getItem(DEMO_CRED_KEY) ?? "null"); } catch {}
    if (saved?.email === email) return setCred(saved);
    // Opened on a device that doesn't know the password (or an older demo): set a new one for this demo account.
    const password = `Demo-${Math.random().toString(36).slice(2, 10)}-2026`;
    const { error } = await sb!.auth.updateUser({ password });
    if (error) return setMsg("לא הצלחנו להכין פרטי כניסה. נסו שוב.");
    rememberDemo(email, password);
    setCred({ email, password });
  }
  const copy = async (t: string, what: string) => { await navigator.clipboard?.writeText(t).catch(() => {}); setMsg(`${what} הועתק.`); };

  return (
    <div className="demo-dev">
      <button type="button" className="textlink small" onClick={show} aria-expanded={open}>📱 כניסה ממכשיר אחר</button>
      {open && (
        <div className="demo-dev__box" role="dialog" aria-label="כניסה להדגמה ממכשיר אחר">
          {cred ? (
            <>
              <p className="small">כדי להיכנס לאותה הדגמה (אותו מלאי, לידים והגדרות) מטלפון או ממחשב אחר:</p>
              <div className="demo-dev__row">
                <a className="btn btn--primary btn--sm" href={`https://wa.me/?text=${encodeURIComponent(`כניסה להדגמה של AutoMoto: ${demoLink(cred.email, cred.password)}`)}`} target="_blank" rel="noreferrer">שליחת קישור בוואטסאפ</a>
                <button type="button" className="btn btn--ghost btn--sm" onClick={() => copy(demoLink(cred.email, cred.password), "הקישור")}>העתקת קישור</button>
              </div>
              <p className="small muted">או התחברות רגילה עם:</p>
              <dl className="demo-dev__cred">
                <div><dt>אימייל</dt><dd dir="ltr">{cred.email}</dd><button type="button" className="textlink small" onClick={() => copy(cred.email, "האימייל")}>העתקה</button></div>
                <div><dt>סיסמה</dt><dd dir="ltr">{cred.password}</dd><button type="button" className="textlink small" onClick={() => copy(cred.password, "הסיסמה")}>העתקה</button></div>
              </dl>
              <p className="small muted">כל מי שמקבל את הקישור נכנס לחשבון ההדמיה הזה. בחשבון הדמיה יש רק נתונים לדוגמה.</p>
            </>
          ) : !msg ? <p className="small muted">מכינים פרטי כניסה…</p> : null}
          {msg && <p className="small" role="status">{msg}</p>}
        </div>
      )}
    </div>
  );
}
