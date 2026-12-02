"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useContext, useEffect, useState } from "react";
import { Icon, type IconName } from "./icons";
import { LEADS } from "./sample";

const NAV: { href: string; label: string; icon: IconName; count?: number }[] = [
  { href: "/v2/pro", label: "סקירה כללית", icon: "overview" },
  { href: "/v2/pro/hunt", label: "ציד עסקאות", icon: "target" },
  { href: "/v2/pro/analysis", label: "ניתוח עסקה", icon: "calc" },
  { href: "/v2/pro/inventory", label: "המלאי שלי", icon: "car" },
  { href: "/v2/pro/sales", label: "מכירות ולידים", icon: "sales", count: LEADS.filter((l) => l.status === "new").length },
];

interface AiCtx { open: boolean; context: string | null; show: (context?: string) => void; hide: () => void }
const Ai = createContext<AiCtx>({ open: false, context: null, show: () => {}, hide: () => {} });
export const useAi = () => useContext(Ai);

const TITLES: Record<string, string> = {
  "/v2/pro": "סקירה כללית", "/v2/pro/hunt": "ציד עסקאות", "/v2/pro/analysis": "ניתוח עסקה",
  "/v2/pro/inventory": "המלאי שלי", "/v2/pro/sales": "מכירות ולידים", "/v2/pro/ai": "AutoMoto AI", "/v2/pro/settings": "הגדרות וחשבון",
};

function AiPanel({ context, onClose }: { context: string | null; onClose: () => void }) {
  const [q, setQ] = useState("");
  return (
    <aside className="ai-panel" aria-label="AutoMoto AI">
      <div className="ai-panel__head">
        <Icon name="ai" className="acc" />
        <strong>AutoMoto AI</strong>
        <button className="b b--ghost b--icon b--sm" onClick={onClose} aria-label="סגירת העוזר"><Icon name="x" size="sm" /></button>
      </div>
      <div className="ai-ctx"><Icon name="info" size="sm" />הקשר: <b>{context ?? "מסך נוכחי"}</b></div>
      <div className="ai-log">
        <div className="msg msg--user">מה המחיר המרבי ליעד רווח של 7,000 ₪?</div>
        <div className="msg msg--ai">
          <div className="msg__who"><Icon name="ai" size="sm" />AutoMoto AI</div>
          לפי מחיר מכירה צפוי של ₪32,000 ועלויות הכנה של ₪2,000:
          <div className="msg__card">
            <span className="muted small">מחיר רכישה מרבי</span>
            <span className="msg__big money">₪23,000</span>
            <span className="small muted">חישוב מתוך מחשבון העסקה, לא הערכה של הבינה המלאכותית</span>
          </div>
          <div className="msg__note"><Icon name="shield" size="sm" />פעולות שמשנות נתונים או פונות ללקוח דורשות את אישורך</div>
        </div>
      </div>
      <div className="ai-chips">
        {["סכם את העסקה", "מה הסיכונים?", "השווה לרכבים דומים"].map((c) => <button key={c} className="ai-chip" onClick={() => setQ(c)}>{c}</button>)}
      </div>
      <form className="ai-input" onSubmit={(e) => { e.preventDefault(); setQ(""); }}>
        <input className="input" placeholder="שאל על העסקה או הרכב" value={q} onChange={(e) => setQ(e.target.value)} />
        <button className="b b--acc b--icon" aria-label="שליחה"><Icon name="send" size="sm" /></button>
      </form>
    </aside>
  );
}

export default function ProShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const [ai, setAi] = useState<{ open: boolean; context: string | null }>({ open: false, context: null });
  const [bell, setBell] = useState(false);
  useEffect(() => { const k = (e: KeyboardEvent) => e.key === "Escape" && setAi((a) => ({ ...a, open: false })); window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, []);
  const onAiPage = path === "/v2/pro/ai";
  const panel = ai.open && !onAiPage;
  const cur = (h: string) => (path === h ? "page" : undefined);

  return (
    <Ai.Provider value={{ open: ai.open, context: ai.context, show: (context) => setAi({ open: true, context: context ?? null }), hide: () => setAi((a) => ({ ...a, open: false })) }}>
      <div className={`v2-pro ${panel ? "has-ai" : ""}`}>
        <nav className="sb" aria-label="AutoMoto Pro">
          <Link href="/v2" className="sb__brand" aria-label="AutoMoto">
            <span className="sb__mark"><Icon name="logo" /></span>
            <span>Auto<b>Moto</b><small>Pro</small></span>
          </Link>
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} aria-current={cur(n.href)} title={n.label}>
              <Icon name={n.icon} /><span>{n.label}</span>{n.count ? <em className="sb__count">{n.count}</em> : null}
            </Link>
          ))}
          <span className="sb__label">עוזר</span>
          <Link href="/v2/pro/ai" className="sb__ai" aria-current={cur("/v2/pro/ai")} title="AutoMoto AI"><Icon name="ai" /><span>AutoMoto AI</span></Link>
          <div className="sb__foot">
            <Link href="/v2/pro/settings" aria-current={cur("/v2/pro/settings")} title="הגדרות וחשבון"><Icon name="settings" /><span>הגדרות וחשבון</span></Link>
            <div className="sb__user"><span className="sb__avatar">ס</span><div><strong>מגרש הדגמה</strong><span>סוחר מאומת</span></div></div>
          </div>
        </nav>

        <div className="pro-main">
          <header className="topbar">
            <div className="topbar__crumbs"><span>סביבת סוחרים</span><Icon name="chevL" size="sm" /><strong>{TITLES[path] ?? "AutoMoto Pro"}</strong></div>
            <div className="topbar__search"><Icon name="search" size="sm" /><input className="input" placeholder="חיפוש רכב, לוחית או ליד" aria-label="חיפוש" /></div>
            <span className="topbar__demo">הדמיית עיצוב • נתוני דוגמה</span>
            <div style={{ position: "relative" }}>
              <button className="b b--ghost b--icon" aria-label="התראות" aria-expanded={bell} onClick={() => setBell(!bell)}><Icon name="bell" /><i className="pip" /></button>
              {bell && (
                <div className="panel" style={{ position: "absolute", insetInlineEnd: 0, top: 44, width: 300, zIndex: 40 }}>
                  <div className="panel__head"><h3>התראות</h3></div>
                  <div className="attn">
                    <Link href="/v2/pro/sales" onClick={() => setBell(false)}><span className="attn__ic attn__ic--acc"><Icon name="sales" size="sm" /></span><div><strong>2 פניות חדשות</strong><span>Toyota Yaris · Hyundai i20</span></div></Link>
                    <Link href="/v2/pro/hunt" onClick={() => setBell(false)}><span className="attn__ic"><Icon name="target" size="sm" /></span><div><strong>5 רכבים חדשים בחיפוש השמור</strong><span>מאז הביקור הקודם</span></div></Link>
                  </div>
                </div>
              )}
            </div>
            {!onAiPage && <button className="b b--sm" onClick={() => setAi({ open: !ai.open, context: ai.context })} aria-pressed={ai.open}><Icon name="ai" size="sm" className="acc" />AI</button>}
          </header>
          {children}
        </div>

        {panel && <AiPanel context={ai.context ?? TITLES[path] ?? null} onClose={() => setAi((a) => ({ ...a, open: false }))} />}
        {!panel && !onAiPage && <button className="b b--acc ai-fab" onClick={() => setAi({ open: true, context: null })}><Icon name="ai" size="sm" />AI</button>}

        <nav className="bnav" aria-label="ניווט">
          {NAV.map((n) => <Link key={n.href} href={n.href} aria-current={cur(n.href)}><Icon name={n.icon} /><span>{n.label.split(" ")[0]}</span></Link>)}
        </nav>
      </div>
    </Ai.Provider>
  );
}
