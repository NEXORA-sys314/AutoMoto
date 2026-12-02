"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { Logo, Menu, X } from "./Icons";
import { useAccount } from "./useAccount";

// The site leads with the dealer tools; buyer pages are linked from the footer ("לקונים").
const LINKS: { href: string; label: string; badge?: string; accent?: boolean }[] = [
  { href: "/dealer", label: "ציד עסקאות" },
  { href: "/dealer/calculator", label: "מחשבון עסקה" },
  { href: "/dealer/inventory", label: "מלאי" },
  { href: "/dealer/leads", label: "לידים" },
  { href: "/market", label: "מחירי שוק" },
  { href: "/dealer", label: "אזור הסוחרים", accent: true },
];

export function Brand() {
  return (
    <Link href="/" className="brand" aria-label="AutoMoto — דף הבית">
      <span className="brand__mark"><Logo /></span>
      <span>Auto<b>Moto</b></span>
    </Link>
  );
}

export default function Header({ solid = false }: { solid?: boolean }) {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const { account } = useAccount();
  const path = usePathname();
  // Active link: exact page match (the orange "אזור הסוחרים" stays orange, it is not an "active" marker).
  const current = (l: { href: string; accent?: boolean }) => (!l.accent && path === l.href ? "page" : undefined);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 24);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  return (
    <header className={`header ${solid ? "header--solid" : ""} ${scrolled || open ? "header--scrolled" : ""}`}>
      <div className="container header__in">
        <Brand />
        <nav className="nav" aria-label="ניווט ראשי">
          {LINKS.map((l) => <Link key={l.label} href={l.href} aria-current={current(l)} className={l.accent ? "nav__accent" : undefined}>{l.label}{l.badge && <span className="nav-badge">{l.badge}</span>}</Link>)}
        </nav>
        <div className="header__actions">
          <div className="header__auth">
            {account ? (
              <Link href="/account" className="header__user"><span className="header__avatar">{account.name.slice(0, 1)}</span>{account.name}</Link>
            ) : (
              <>
                <Link href="/login">התחברות</Link>
                <Link href="/login?mode=register">הרשמה</Link>
              </>
            )}
          </div>
          <button className="menu-btn" aria-label={open ? "סגירת תפריט" : "פתיחת תפריט"} aria-expanded={open} onClick={() => setOpen(!open)}>
            {open ? <X size={24} /> : <Menu />}
          </button>
        </div>
      </div>
      {open && (
        <nav className="mobile-nav" aria-label="ניווט נייד" onClick={() => setOpen(false)}>
          {LINKS.map((l) => <Link key={l.label} href={l.href} aria-current={current(l)} className={l.accent ? "nav__accent" : undefined}>{l.label}</Link>)}
          {account ? <Link href="/account">החשבון שלי</Link> : <Link href="/login">התחברות / הרשמה</Link>}
          <Link href="/buyers" className="mobile-nav__minor">לקונים: חיפוש רכב לעצמכם</Link>
        </nav>
      )}
    </header>
  );
}
