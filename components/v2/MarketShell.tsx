"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "./icons";

/** AutoMoto Market: the public site. Three items only; the Pro workspace is a separate shell. */
export default function MarketShell({ children, over = false, foot = true }: { children: React.ReactNode; over?: boolean; foot?: boolean }) {
  const path = usePathname();
  const cur = (h: string) => (path === h || (h !== "/v2" && path.startsWith(h)) ? "page" : undefined);
  return (
    <>
      <header className={`mk-head ${over ? "is-over" : ""}`}>
        <Link href="/v2" className="mk-brand"><span className="sb__mark"><Icon name="logo" /></span><span>Auto<b>Moto</b></span></Link>
        <nav className="mk-nav" aria-label="AutoMoto Market">
          <Link href="/v2/search" aria-current={cur("/v2/search")}>חיפוש רכבים</Link>
          <Link href="/v2/sell" aria-current={cur("/v2/sell")}>מכירת רכב</Link>
        </nav>
        <div className="mk-head__end">
          <Link href="/v2/login" className="b b--ghost b--sm">התחברות</Link>
          <Link href="/v2/pro" className="b b--acc b--sm">כניסה לאזור הסוחרים</Link>
        </div>
      </header>
      {children}
      {foot && (
        <footer className="mk-foot">
          <div className="mk-wrap">
            <span>© 2026 AutoMoto · הערכות שווי השוק הן אומדן בלבד</span>
            <nav>
              <Link href="/v2/search">חיפוש רכבים</Link>
              <Link href="/v2/sell">מכירת רכב</Link>
              <Link href="/v2/pro">AutoMoto Pro</Link>
              <Link href="/v2/privacy">מדיניות פרטיות</Link>
              <Link href="/v2/terms">תנאי שימוש</Link>
            </nav>
          </div>
        </footer>
      )}
    </>
  );
}
