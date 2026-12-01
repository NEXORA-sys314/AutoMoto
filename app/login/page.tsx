import type { Metadata } from "next";
import Header from "@/components/Header";
import Footer from "@/components/Footer";

export const metadata: Metadata = { title: "התחברות", robots: { index: false, follow: true } };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ mode?: string }> }) {
  const register = (await searchParams).mode === "register";
  return (
    <>
      <Header solid />
      <section className="section section--soft" style={{ minHeight: "70vh" }}>
        <div className="container" style={{ maxWidth: 440 }}>
          <div style={{ background: "#fff", borderRadius: "var(--radius-lg)", padding: 32, boxShadow: "var(--shadow)", display: "grid", gap: 16 }}>
            <h1 style={{ margin: 0, fontSize: 28 }}>{register ? "יצירת חשבון" : "ברוכים השבים"}</h1>
            <p style={{ margin: 0, color: "var(--ink-2)" }}>חשבונות משתמש יושקו בקרוב. בינתיים, רכבים שמורים והתראות נשמרים בדפדפן ובאימייל.</p>
            <label className="field"><span>אימייל</span><input type="email" dir="ltr" disabled placeholder="you@example.com" /></label>
            <label className="field"><span>סיסמה</span><input type="password" disabled /></label>
            <button className="btn btn--primary btn--lg" disabled>{register ? "הרשמה" : "התחברות"} — בקרוב</button>
            <a className="btn btn--ghost" href="/#alerts">בינתיים — הגדירו התראת עסקה</a>
          </div>
        </div>
      </section>
      <Footer />
    </>
  );
}
