"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { supabase, type Role } from "@/lib/supabaseBrowser";
import { Check } from "./Icons";
import { validBusinessId, validPhoneNumber } from "@/lib/ids";
import { isDemoEmail, rememberDemo } from "./dealer/DemoDevices";

type Mode = "login" | "register" | "reset";

const ERR: [RegExp, string][] = [
  [/invalid login credentials/i, "האימייל או הסיסמה לא נכונים"],
  [/email not confirmed/i, "החשבון עוד לא הופעל. נסו שוב בעוד רגע."],
  [/already registered|already been registered/i, "כבר יש חשבון עם האימייל הזה. נסו להתחבר."],
  [/password should be at least/i, "הסיסמה צריכה להכיל לפחות 8 תווים"],
  [/email rate limit/i, "המערכת עמוסה כרגע. נסו שוב בעוד כמה דקות."],
  [/rate limit|too many/i, "יותר מדי ניסיונות. נסו שוב בעוד כמה דקות."],
  [/invalid email|unable to validate email/i, "כתובת האימייל לא תקינה"],
];
const heErr = (m: string) => ERR.find(([r]) => r.test(m))?.[1] ?? "משהו השתבש. נסו שוב.";

export default function AuthForm({ initial, initialRole, next, demo: startDemo }: { initial: Mode; initialRole?: Role; next?: string; demo?: boolean }) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>(initial);
  const [role, setRole] = useState<Role | null>(initialRole ?? null);
  const [f, setF] = useState({ name: "", business: "", businessId: "", phone: "", city: "", email: "", password: "", terms: false });
  const [state, setState] = useState<{ kind: "idle" | "busy" | "err" | "sent"; msg?: string }>({ kind: "idle" });
  const set = (p: Partial<typeof f>) => setF({ ...f, ...p });
  const sb = supabase();
  // POC walkthrough: fills made-up business details; the account opens at once and is marked as a demo.
  const [demo, setDemo] = useState(false);
  const fillDemo = () => {
    const tag = Math.random().toString(36).slice(2, 8);
    setDemo(true);
    setF({ ...f, business: "מגרש הדגמה", businessId: "000000018", name: "סוחר לדוגמה", phone: "050-1234567", city: "תל אביב",
      email: `demo-${tag}@example.com`, password: `Demo-${tag}-2026`, terms: true });
  };
  // One click into the demo: opens a fresh demo dealer account with made-up details and logs straight in.
  async function enterDemo() {
    if (!sb) return setState({ kind: "err", msg: "החשבונות לא זמינים כרגע" });
    setState({ kind: "busy", msg: "demo" });
    const tag = Math.random().toString(36).slice(2, 10);
    const email = `demo-${tag}@example.com`, password = `Demo-${tag}-2026`;
    const d = { business: "מגרש הדגמה", businessId: "000000018", name: "סוחר לדוגמה", phone: "050-1234567", city: "תל אביב" };
    const { data, error } = await sb.auth.signUp({
      email, password,
      options: { data: { role: "dealer", demo: true, full_name: d.name, phone: d.phone, business_name: d.business, city: d.city } },
    });
    if (error) return setState({ kind: "err", msg: heErr(error.message) });
    if (!data.session) {
      const login = await sb.auth.signInWithPassword({ email, password });
      if (login.error) return setState({ kind: "err", msg: heErr(login.error.message) });
    }
    await sb.rpc("automoto_dealer_apply", { p_business_name: d.business, p_business_id: d.businessId, p_contact_name: d.name, p_phone: d.phone, p_city: d.city, p_demo: true });
    rememberDemo(email, password);
    router.push(next ?? "/dealer");
  }
  /** A link from "log in from another device" opens the same demo account here. Demo accounts only. */
  async function openSharedDemo(code: string) {
    let email = "", password = "";
    try { [email, password] = atob(code).split(/:(.*)/s); } catch {}
    if (!sb || !isDemoEmail(email) || !password) return setState({ kind: "err", msg: "הקישור להדגמה לא תקין. אפשר להיכנס להדגמה חדשה בכפתור למטה." });
    setState({ kind: "busy", msg: "demo" });
    const { error } = await sb.auth.signInWithPassword({ email, password });
    if (error) return setState({ kind: "err", msg: "הקישור להדגמה כבר לא בתוקף (אולי הסיסמה הוחלפה). בקשו קישור חדש, או היכנסו להדגמה חדשה." });
    rememberDemo(email, password);
    router.push("/dealer");
  }
  useEffect(() => {
    const code = new URLSearchParams(window.location.search).get("demo_login");
    if (code) openSharedDemo(code); else if (startDemo) enterDemo();
    /* eslint-disable-next-line react-hooks/exhaustive-deps */
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!sb) return setState({ kind: "err", msg: "החשבונות לא זמינים כרגע" });
    setState({ kind: "busy" });
    const redirect = `${window.location.origin}/account`;
    if (mode === "login") {
      const { data, error } = await sb.auth.signInWithPassword({ email: f.email.trim(), password: f.password });
      if (error) return setState({ kind: "err", msg: heErr(error.message) });
      router.push(next ?? (data.user?.user_metadata?.role === "dealer" ? "/dealer" : "/account"));
      return;
    }
    if (mode === "reset") {
      const { error } = await sb.auth.resetPasswordForEmail(f.email.trim(), { redirectTo: `${redirect}?reset=1` });
      if (error) return setState({ kind: "err", msg: heErr(error.message) });
      return setState({ kind: "sent", msg: "שלחנו קישור לאיפוס סיסמה לאימייל שלכם." });
    }
    if (f.password.length < 8) return setState({ kind: "err", msg: "הסיסמה צריכה להכיל לפחות 8 תווים" });
    if (role === "dealer" && !validBusinessId(f.businessId)) return setState({ kind: "err", msg: "מספר העוסק / ח.פ. לא תקין (9 ספרות)" });
    if (role === "dealer" && !validPhoneNumber(f.phone)) return setState({ kind: "err", msg: "מספר הטלפון לא תקין" });
    const { data, error } = await sb.auth.signUp({
      email: f.email.trim(), password: f.password,
      options: {
        emailRedirectTo: redirect,
        data: { role, full_name: f.name.trim(), phone: f.phone.trim() || undefined, ...(role === "dealer" ? { business_name: f.business.trim(), city: f.city.trim() } : {}) },
      },
    });
    if (error) return setState({ kind: "err", msg: heErr(error.message) });
    // No email confirmation for now: accounts are confirmed on creation, so log straight in.
    if (!data.session) {
      const login = await sb.auth.signInWithPassword({ email: f.email.trim(), password: f.password });
      if (login.error) return setState({ kind: "err", msg: heErr(login.error.message) });
    }
    if (role === "dealer") {
      // Dealer verification request: the database sets the status (pending) and the owner approves it.
      await sb.rpc("automoto_dealer_apply", { p_business_name: f.business, p_business_id: f.businessId, p_contact_name: f.name, p_phone: f.phone, p_city: f.city, p_demo: demo });
      if (demo) rememberDemo(f.email.trim(), f.password);
      router.push("/dealer");
      return;
    }
    router.push(next ?? "/account");
  }

  if (state.kind === "busy" && state.msg === "demo") {
    return (
      <div className="auth-card auth-card--done" role="status">
        <h1>פותחים את חשבון ההדגמה…</h1>
        <p>עוד רגע תיכנסו לאתר.</p>
      </div>
    );
  }

  if (state.kind === "sent") {
    return (
      <div className="auth-card auth-card--done" role="status">
        <span className="sell-done__ic"><Check /></span>
        <h1>כמעט סיימנו</h1>
        <p>{state.msg}</p>
        <button className="textlink" onClick={() => { setMode("login"); setState({ kind: "idle" }); }}>חזרה להתחברות</button>
      </div>
    );
  }

  // Registration starts with choosing the account type.
  if (mode === "register" && !role) {
    return (
      <div className="auth-card">
        <h1>יצירת חשבון</h1>
        <p className="auth-sub">איך תשתמשו ב־AutoMoto?</p>
        <div className="role-pick">
          <button type="button" className="role-card" onClick={() => setRole("buyer")}>
            <span className="role-card__ic" aria-hidden>🔎</span>
            <strong>אני מחפש/ת רכב</strong>
            <span>חשבון קונה: שמירת רכבים, התראות על עסקאות, שיחות עם העוזר החכם ומכירת הרכב הפרטי שלכם.</span>
          </button>
          <button type="button" className="role-card" onClick={() => setRole("dealer")}>
            <span className="role-card__ic" aria-hidden>🏢</span>
            <strong>אני סוחר/ת רכב</strong>
            <span>חשבון עסקי למגרשים וסוחרים: ציד רכבים מתחת למחיר השוק ומחשבון שאומר כמה מקסימום לשלם. החשבון נפתח אחרי אימות העסק.</span>
          </button>
        </div>
        <p className="auth-switch">כבר יש לכם חשבון? <button className="textlink" onClick={() => setMode("login")}>התחברות</button></p>
      </div>
    );
  }

  return (
    <form className="auth-card" onSubmit={submit}>
      <h1>{mode === "login" ? "ברוכים השבים" : mode === "reset" ? "איפוס סיסמה" : role === "dealer" ? "חשבון סוחר" : "חשבון קונה"}</h1>
      {mode === "register" && (
        <p className="auth-sub">
          {role === "dealer" ? (demo ? "חשבון הדמיה: כל הכלים נפתחים מיד, עם נתוני שוק אמיתיים." : "אחרי ההרשמה נאמת את מספר העוסק (בדרך כלל עד יום עסקים) והכלים ייפתחו.") : "חינם. שומרים רכבים, מקבלים התראות על עסקאות ומפרסמים רכב למכירה."}
          {" "}<button type="button" className="textlink" onClick={() => setRole(null)}>החלפת סוג חשבון</button>
        </p>
      )}
      {mode === "register" && role === "dealer" && (
        <div className="demo-box">
          {demo
            ? <p>✓ מולאו פרטי הדמיה. החשבון ייפתח מיד, בלי אימות, ויסומן "הדמיה". שמרו את הסיסמה: <b dir="ltr">{f.password}</b></p>
            : <><p>רק רוצים לראות איך זה עובד? אפשר להירשם עם פרטים לדוגמה.</p><button type="button" className="btn btn--ghost btn--sm" onClick={fillDemo}>מילוי פרטי הדמיה</button></>}
        </div>
      )}
      {mode === "register" && role === "dealer" && (
        <div className="field-pair">
          <label className="field"><span>שם העסק / המגרש *</span><input required value={f.business} onChange={(e) => set({ business: e.target.value })} autoComplete="organization" /></label>
          <label className="field"><span>מספר עוסק / ח.פ. *</span><input required inputMode="numeric" dir="ltr" value={f.businessId} onChange={(e) => set({ businessId: e.target.value })} placeholder="9 ספרות" /></label>
        </div>
      )}
      {mode === "register" && (
        <label className="field"><span>{role === "dealer" ? "שם איש הקשר *" : "שם מלא *"}</span><input required value={f.name} onChange={(e) => set({ name: e.target.value })} autoComplete="name" /></label>
      )}
      {mode === "register" && role === "dealer" && (
        <div className="field-pair">
          <label className="field"><span>טלפון *</span><input required type="tel" dir="ltr" value={f.phone} onChange={(e) => set({ phone: e.target.value })} autoComplete="tel" /></label>
          <label className="field"><span>עיר *</span><input required value={f.city} onChange={(e) => set({ city: e.target.value })} /></label>
        </div>
      )}
      <label className="field"><span>אימייל</span><input required type="email" dir="ltr" value={f.email} onChange={(e) => set({ email: e.target.value })} autoComplete="email" placeholder="you@example.com" /></label>
      {mode !== "reset" && (
        <label className="field"><span>סיסמה{mode === "register" ? " (לפחות 8 תווים)" : ""}</span>
          <input required type="password" minLength={mode === "register" ? 8 : undefined} value={f.password} onChange={(e) => set({ password: e.target.value })} autoComplete={mode === "login" ? "current-password" : "new-password"} />
        </label>
      )}
      {mode === "register" && (
        <label className="check"><input type="checkbox" required checked={f.terms} onChange={(e) => set({ terms: e.target.checked })} /> אני מסכים/ה ל<Link href="/terms" target="_blank">תנאי השימוש</Link> ול<Link href="/privacy" target="_blank">מדיניות הפרטיות</Link></label>
      )}
      {state.kind === "err" && <p className="form-msg form-msg--err" role="alert">{state.msg}</p>}
      <button className="btn btn--primary btn--lg" disabled={state.kind === "busy"}>
        {state.kind === "busy" ? "רגע…" : mode === "login" ? "התחברות" : mode === "reset" ? "שליחת קישור לאיפוס" : "יצירת חשבון"}
      </button>
      {mode === "login" && (
        <>
          <div className="demo-box">
            <p>רוצים רק לראות את המערכת? כניסה לחשבון הדגמה, בלי הרשמה.</p>
            <button type="button" className="btn btn--ghost btn--sm" onClick={enterDemo}>כניסה להדגמה</button>
          </div>
          <button type="button" className="textlink auth-forgot" onClick={() => { setMode("reset"); setState({ kind: "idle" }); }}>שכחתי סיסמה</button>
          <p className="auth-switch">אין לכם חשבון? <button type="button" className="textlink" onClick={() => { setMode("register"); setRole(null); setState({ kind: "idle" }); }}>הרשמה</button></p>
        </>
      )}
      {mode !== "login" && <p className="auth-switch">כבר יש לכם חשבון? <button type="button" className="textlink" onClick={() => { setMode("login"); setState({ kind: "idle" }); }}>התחברות</button></p>}
    </form>
  );
}
