"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useDealer } from "./dealer/useDealer";
import { Brand } from "./Header";

const P = {
  hunt: "M11 19a8 8 0 1 0 0-16a8 8 0 0 0 0 16zM21 21l-4.3-4.3",
  calc: "M6 2h12a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zM8 6h8M8 11h.01M12 11h.01M16 11h.01M8 15h.01M12 15h.01M16 15h.01M8 19h8",
  stock: "M12 2 2 7l10 5 10-5zM2 17l10 5 10-5M2 12l10 5 10-5",
  leads: "M21 12a8 8 0 0 1-11.6 7.1L4 21l1.9-5.4A8 8 0 1 1 21 12z",
  fold: "M15 6l-6 6 6 6",
  user: "M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8a4 4 0 0 0 0 8z",
};

/** After sign-in, the work pages use one navigation: this fixed sidebar on the right (the top bar steps aside). */
export const APP_LINKS = [
  { href: "/dealer", label: "ציד עסקאות", icon: P.hunt },
  { href: "/dealer/calculator", label: "מחשבון ושווי שוק", icon: P.calc },
  { href: "/dealer/inventory", label: "מלאי", icon: P.stock },
  { href: "/dealer/leads", label: "לידים", icon: P.leads },
];

const MINI_KEY = "automoto:side-mini";

const Ic = ({ d }: { d: string }) => <svg viewBox="0 0 24 24" className="side__ic" aria-hidden><path d={d} /></svg>;

export default function AppSidebar({ name }: { name: string }) {
  const path = usePathname();
  const { dealer } = useDealer();
  // Collapsed to a narrow icon rail; remembered on this device.
  const [mini, setMini] = useState(false);
  // The demo account starts with it folded, unless the visitor opened it before.
  const demoStart = !!dealer?.is_demo;
  useEffect(() => {
    let saved: string | null = null;
    try { saved = localStorage.getItem(MINI_KEY); } catch {}
    setMini(saved === null ? demoStart : saved === "1");
  }, [demoStart]);
  useEffect(() => {
    document.documentElement.classList.toggle("side-mini", mini);
    return () => document.documentElement.classList.remove("side-mini");
  }, [mini]);
  const fold = () => { const v = !mini; setMini(v); try { localStorage.setItem(MINI_KEY, v ? "1" : "0"); } catch {} };
  return (
    <aside className="side" aria-label="ניווט ראשי">
      <div className="side__brand"><Brand />
        <button type="button" className="side__fold" onClick={fold} aria-expanded={!mini} aria-label={mini ? "הרחבת התפריט" : "כיווץ התפריט"} title={mini ? "הרחבת התפריט" : "כיווץ התפריט"}><Ic d={P.fold} /></button>
      </div>
      {dealer && (
        <div className="side__who">
          <strong>{dealer.business_name}</strong>
          {dealer.is_demo ? <span className="role-badge role-badge--demo">חשבון הדמיה</span>
            : dealer.status === "approved" ? <span className="side__ok">סוחר מאומת ✓</span>
            : <span className="side__pending">בבדיקה</span>}
        </div>
      )}
      <nav className="side__nav">
        {APP_LINKS.map((l) => (
          <Link key={l.href} href={l.href} className={path === l.href ? "on" : ""} aria-current={path === l.href ? "page" : undefined} title={mini ? l.label : undefined}><Ic d={l.icon} /><span className="side__label">{l.label}</span></Link>
        ))}
      </nav>
      <Link href="/account" className={`side__me ${path === "/account" ? "on" : ""}`} aria-current={path === "/account" ? "page" : undefined}>
        <span className="header__avatar">{name.slice(0, 1)}</span><span className="side__label">{name}<small>האזור האישי</small></span>
      </Link>
    </aside>
  );
}
