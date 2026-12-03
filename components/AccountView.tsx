"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { supabase } from "@/lib/supabaseBrowser";
import { useAccount } from "./useAccount";
import { useFavorites } from "./useFavorites";

function NewPassword() {
  const [pw, setPw] = useState("");
  const [msg, setMsg] = useState("");
  return (
    <form className="account-box" onSubmit={async (e) => {
      e.preventDefault();
      const { error } = await supabase()!.auth.updateUser({ password: pw });
      setMsg(error ? "לא הצלחנו לעדכן. נסו שוב." : "הסיסמה עודכנה.");
    }}>
      <h2>סיסמה חדשה</h2>
      <label className="field"><span>סיסמה חדשה (לפחות 8 תווים)</span><input type="password" minLength={8} required value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" /></label>
      <button className="btn btn--primary">עדכון סיסמה</button>
      {msg && <p className="muted">{msg}</p>}
    </form>
  );
}

function View() {
  const { account, signOut } = useAccount();
  const { favs } = useFavorites();
  const router = useRouter();
  const reset = useSearchParams().get("reset") === "1";

  if (account === undefined) return <div className="auth-card"><div className="skeleton" style={{ height: 120 }} /></div>;
  if (!account) {
    return (
      <div className="auth-card">
        <h1>לא מחוברים</h1>
        <p className="auth-sub">התחברו כדי לראות את החשבון שלכם.</p>
        <Link href="/login" className="btn btn--primary btn--lg">התחברות</Link>
        <Link href="/login?mode=register" className="btn btn--ghost">יצירת חשבון</Link>
      </div>
    );
  }
  const dealer = account.role === "dealer";
  return (
    <div className="account">
      <div className="account__head">
        <div>
          <span className={`role-badge role-badge--${account.role}`}>{dealer ? "חשבון סוחר" : "חשבון קונה"}</span>
          <h1>שלום, {account.name}</h1>
          <p>{dealer && account.businessName ? `${account.businessName} · ` : ""}{account.email}</p>
        </div>
        <button className="btn btn--ghost" onClick={async () => { await signOut(); router.push("/"); }}>התנתקות</button>
      </div>
      {reset && <NewPassword />}
      {dealer ? (
        <div className="account-grid">
          <Link href="/dealer" className="account-tile"><strong>🎯</strong><span>ציד עסקאות</span></Link>
          <Link href="/dealer/calculator" className="account-tile"><strong>🧮</strong><span>מחשבון ושווי שוק</span></Link>
          <Link href="/market" className="account-tile"><strong>📈</strong><span>מה קורה בשוק</span></Link>
        </div>
      ) : (
        <div className="account-grid">
          <Link href="/search" className="account-tile"><strong>{favs.size}</strong><span>רכבים שמורים</span></Link>
          <Link href="/search?chat=1" className="account-tile"><strong>AI</strong><span>שיחה עם העוזר החכם</span></Link>
          <Link href="/buyers#alerts" className="account-tile"><strong>🔔</strong><span>התראות על עסקאות</span></Link>
          <Link href="/sell" className="account-tile"><strong>₪</strong><span>מכירת הרכב שלי</span></Link>
          <Link href="/market" className="account-tile"><strong>📈</strong><span>כמה שווה הרכב שלי</span></Link>
        </div>
      )}
    </div>
  );
}

export default function AccountView() {
  return <Suspense><View /></Suspense>;
}
