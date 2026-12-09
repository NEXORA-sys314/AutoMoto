"use client";
import Link from "next/link";
import DealerApply from "./DealerApply";
import DemoDevices from "./DemoDevices";
import { useDealer, type Dealer } from "./useDealer";

/** Who is signed in (business + status). Navigation lives in one place only: the sidebar / top bar. */
export function DealerNav({ dealer }: { dealer: Dealer }) {
  return (
    <div className={`dealer-nav ${dealer.is_demo ? "dealer-nav--demo" : ""}`}>
      <div className="dealer-nav__who">
        {dealer.is_demo ? <span className="role-badge role-badge--demo">חשבון הדמיה</span> : <span className="role-badge role-badge--dealer">סוחר מאומת ✓</span>}
        <strong>{dealer.business_name}</strong>
      </div>
      {dealer.is_demo && <DemoDevices />}
    </div>
  );
}

/** Dealer tools open only to approved dealers. Everyone else sees the right next step. */
export default function DealerGate({ children }: { children: (d: Dealer) => React.ReactNode }) {
  const { account, dealer, refresh } = useDealer();

  if (dealer === undefined) return <div className="dealer-state"><div className="skeleton" style={{ height: 160 }} /></div>;
  if (!account) {
    return (
      <div className="dealer-state auth-card">
        <h1>אזור הסוחרים</h1>
        <p className="auth-sub">כלים לסוחרי רכב: ציד רכבים מתחת למחיר השוק ומחשבון שאומר כמה מקסימום לשלם כדי להרוויח.</p>
        <Link href="/login?mode=register&role=dealer" className="btn btn--primary btn--lg">פתיחת חשבון סוחר</Link>
        <Link href="/login?mode=register&role=dealer&demo=1" className="btn btn--ghost">צפייה בהדמיה (בלי פרטים אמיתיים)</Link>
        <Link href="/login?next=/dealer" className="textlink">כבר יש לי חשבון</Link>
      </div>
    );
  }
  if (!dealer) {
    return (
      <div className="dealer-state">
        <DealerApply initial={{ contact_name: account.name, phone: account.phone, business_name: account.businessName }} onDone={refresh} />
      </div>
    );
  }
  if (dealer.status === "pending") {
    return (
      <div className="dealer-state auth-card">
        <span className="sell-done__ic" aria-hidden>⏳</span>
        <h1>החשבון בבדיקה</h1>
        <p className="auth-sub">קיבלנו את הפרטים של <b>{dealer.business_name}</b>. אנחנו מאמתים את מספר העוסק, ובדרך כלל זה לוקח עד יום עסקים. ברגע שהחשבון יאושר הכלים ייפתחו כאן.</p>
        <button className="btn btn--ghost" onClick={refresh}>בדיקה שוב</button>
      </div>
    );
  }
  if (dealer.status === "rejected") {
    return (
      <div className="dealer-state">
        <div className="notice">לא הצלחנו לאמת את פרטי העסק.{dealer.note ? ` ${dealer.note}` : ""} אפשר לתקן ולשלוח שוב.</div>
        <DealerApply initial={dealer} onDone={refresh} />
      </div>
    );
  }
  return <>{children(dealer)}</>;
}
