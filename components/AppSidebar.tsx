"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useDealer } from "./dealer/useDealer";
import { BrandLogo } from "./Header";

const P = {
  hunt: "M11 19a8 8 0 1 0 0-16a8 8 0 0 0 0 16zM21 21l-4.3-4.3",
  calc: "M6 2h12a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zM8 6h8M8 11h.01M12 11h.01M16 11h.01M8 15h.01M12 15h.01M16 15h.01M8 19h8",
  stock: "M12 2 2 7l10 5 10-5zM2 17l10 5 10-5M2 12l10 5 10-5",
  leads: "M21 12a8 8 0 0 1-11.6 7.1L4 21l1.9-5.4A8 8 0 1 1 21 12z",
  fold: "M15 6l-6 6 6 6",
  market: "M3 3v18h18M7 15l4-4 3 3 6-7",
  tracked: "M6 3h12v18l-6-4-6 4z",
  agent: "M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 16l.7 1.8 1.8.7-1.8.7L19 21l-.7-1.8-1.8-.7 1.8-.7z",
  publish: "M3 11l15-6v14L3 13zM7 12v5a2 2 0 0 0 4 0v-3",
  biz: "M3 21h18M5 21V8l7-5 7 5v13M9 21v-6h6v6",
  user: "M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8a4 4 0 0 0 0 8z",
};

/** After sign-in, the work pages use one navigation: this fixed sidebar on the right (the top bar steps aside). */
export const APP_LINKS = [
  { href: "/dealer", label: "ציד עסקאות", icon: P.hunt },
  { href: "/dealer/market", label: "סקירת שוק", icon: P.market },
  { href: "/dealer/tracked", label: "עסקאות במעקב", icon: P.tracked },
  { href: "/dealer/inventory", label: "ניהול מלאי והכנה", icon: P.stock },
  { href: "/dealer/publish", label: "מרכז פרסום", icon: P.publish },
  { href: "/dealer/leads", label: "ניהול לידים", icon: P.leads },
  { href: "/dealer/business", label: "העסק שלי", icon: P.biz },
  { href: "/dealer/agent", label: "העוזר האישי", icon: P.agent },
];

const MINI_KEY = "automoto:side-mini";

const Ic = ({ d }: { d: string }) => <svg viewBox="0 0 24 24" className="side__ic" aria-hidden><path d={d} /></svg>;

export default function AppSidebar({ name }: { name: string }) {
  const path = usePathname();
  const { dealer } = useDealer();
  // Collapsed to a narrow icon rail; remembered on this device.
  const [mini, setMini] = useState(false);
  // Starts folded, unless the visitor opened it before.
  useEffect(() => {
    let saved: string | null = null;
    try { saved = localStorage.getItem(MINI_KEY); } catch {}
    setMini(saved !== "0");
  }, []);
  useEffect(() => {
    document.documentElement.classList.toggle("side-mini", mini);
    return () => document.documentElement.classList.remove("side-mini");
  }, [mini]);
  const fold = () => { const v = !mini; setMini(v); try { localStorage.setItem(MINI_KEY, v ? "1" : "0"); } catch {} };
  return (
    <aside className="side" aria-label="ניווט ראשי">
      <div className="side__brand"><BrandLogo />
        <button type="button" className="side__fold" onClick={fold} aria-expanded={!mini} aria-label={mini ? "הרחבת התפריט" : "כיווץ התפריט"} title={mini ? "הרחבת התפריט" : "כיווץ התפריט"}><Ic d={P.fold} /></button>
      </div>
      {dealer && (
        <div className="side__who">
          <strong>{dealer.business_name}</strong>
          {dealer.is_demo ? <span className="role-badge role-badge--demo">חשבון הדמיה</span>
            : dealer.status === "approved" ? <span className="side__ok">{dealer.note === "auto" ? "חשבון סוחר" : "סוחר מאומת ✓"}</span>
            : <span className="side__pending">בבדיקה</span>}
        </div>
      )}
      <nav className="side__nav">
        {APP_LINKS.map((l) => (
          <Link key={l.href} href={l.href} className={path === l.href ? "on" : ""} aria-current={path === l.href ? "page" : undefined} title={mini ? l.label : undefined}><Ic d={l.icon} /><span className="side__label">{l.label}</span></Link>
        ))}
      </nav>
      <Link href="/account" className={`side__me ${path === "/account" ? "on" : ""}`} aria-current={path === "/account" ? "page" : undefined}>
        <span className="header__avatar">{name.slice(0, 1)}</span><span className="side__label">{name}<small>פרופיל אישי</small></span>
      </Link>
    </aside>
  );
}
