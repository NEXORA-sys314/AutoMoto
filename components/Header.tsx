"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { Logo, Menu, X } from "./Icons";
import { useAccount } from "./useAccount";
import AppSidebar, { APP_LINKS } from "./AppSidebar";

// The site leads with the dealer tools; buyer pages are linked from the footer ("לקונים").
const LINKS: { href: string; label: string; badge?: string; accent?: boolean }[] = [
  { href: "/dealer", label: "ציד עסקאות" },
  { href: "/dealer/calculator", label: "מחשבון ושווי שוק" },
  { href: "/dealer/inventory", label: "מלאי" },
  { href: "/dealer/leads", label: "לידים" },
  { href: "/market", label: "מחירי שוק" },
];
// Signed-in work pages get the sidebar instead of the top bar.
const APP_PAGES = /^\/(dealer(?!\/ad\/)|market|account)(\/|$)/;

/** The full AutoMoto logo image. */
export function BrandLogo() {
  return (
    <Link href="/" className="brand brand--img" aria-label="AutoMoto — דף הבית">
      <img src="/logo.png" alt="AutoMoto" width={640} height={140} />
    </Link>
  );
}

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
  const current = (l: { href: string }) => (path === l.href ? "page" : undefined);
  const app = !!account && APP_PAGES.test(path ?? "");
  // Signed in: the work menu (as in the sidebar); the bar shows its first items, the phone menu all of them.
  const links: { href: string; label: string; badge?: string }[] = account ? APP_LINKS.slice(0, 4) : LINKS;
  const mobileLinks: { href: string; label: string }[] = account ? APP_LINKS : LINKS;
  useEffect(() => {
    document.documentElement.classList.toggle("has-side", app);
    return () => document.documentElement.classList.remove("has-side");
  }, [app]);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 24);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  return (
    <>
    {app && account && <AppSidebar name={account.name} />}
    <header className={`header ${solid ? "header--solid" : ""} ${scrolled || open ? "header--scrolled" : ""}`}>
      <div className="container header__in">
        <BrandLogo />
        <nav className="nav" aria-label="ניווט ראשי">
          {links.map((l) => <Link key={l.label} href={l.href} aria-current={current(l)}>{l.label}{l.badge && <span className="nav-badge">{l.badge}</span>}</Link>)}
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
          {mobileLinks.map((l) => <Link key={l.label} href={l.href} aria-current={current(l)}>{l.label}</Link>)}
          {account ? <Link href="/account">פרופיל אישי</Link> : <Link href="/login">התחברות / הרשמה</Link>}
          <Link href="/buyers" className="mobile-nav__minor">לקונים: חיפוש רכב לעצמכם</Link>
        </nav>
      )}
    </header>
    </>
  );
}
