"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabaseBrowser";
import { ils } from "@/lib/i18n";
import type { BusinessSettings } from "@/lib/business";
import type { DealerCar } from "@/lib/dealerTypes";
import { LEAD_CHANNEL_HE, type CrmLead } from "@/lib/leads";
import { PERIOD_HE, performance, performanceInsights, type Period } from "@/lib/performance";

const signed = (n: number) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${ils(Math.abs(n))}`;
const monthsTxt = (m: number) => (m === 1 ? "חודש אחד" : `${m} חודשים`);
const dt = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("he-IL", { day: "numeric", month: "numeric", year: "2-digit" }) : "—");

/** Business performance (spec 19): KPIs, income and expenses, goals, deal history, profit by model and by channel, and findings. */
export default function Performance({ cars, settings }: { cars: DealerCar[]; settings: BusinessSettings }) {
  const [period, setPeriod] = useState<Period>("quarter");
  const [leads, setLeads] = useState<CrmLead[]>([]);
  useEffect(() => { supabase()?.from("automoto_leads").select("*").then(({ data }) => setLeads((data ?? []) as CrmLead[])); }, []);
  const pf = useMemo(() => performance(cars, leads, settings, period), [cars, leads, settings, period]);
  const tips = useMemo(() => performanceInsights(pf, settings), [pf, settings]);
  const gap = pf.plannedActual - pf.planned;

  return (
    <>
      <section className="biz__block">
        <div className="perf__head">
          <h2>ביצועים</h2>
          <div className="perf__periods" role="group" aria-label="תקופה">
            {(Object.keys(PERIOD_HE) as Period[]).map((p) => (
              <button key={p} type="button" className={`chip ${period === p ? "chip--on" : ""}`} aria-pressed={period === p} onClick={() => setPeriod(p)}>{PERIOD_HE[p]}</button>
            ))}
          </div>
        </div>
        <p className="muted small">מ־{dt(pf.from)} עד היום ({monthsTxt(pf.months)}).</p>
        <div className="inv-stats biz__stats">
          <div className="is-green"><span>רווח לפני מס</span><b className="num">{ils(pf.profit)}</b><small>לפני הוצאות קבועות</small></div>
          <div><span>רכבים שנמכרו</span><b className="num">{pf.sold}</b><small>מחזור {ils(pf.revenue)}</small></div>
          <div><span>רווח ממוצע לרכב</span><b className="num">{pf.avgProfit !== null ? ils(pf.avgProfit) : "—"}</b><small>לפני תקורה</small></div>
          <div><span>זמן ממוצע במלאי</span><b className="num">{pf.avgDays !== null ? `${pf.avgDays} ימים` : "—"}</b><small>מקנייה עד מכירה</small></div>
          <div><span>הון מושקע במלאי</span><b className="num">{ils(pf.capital)}</b><small>{pf.stock} רכבים עכשיו</small></div>
          <div><span>תחזית מול בפועל</span><b className={`num ${gap < 0 ? "neg" : ""}`}>{pf.compared ? signed(gap) : "—"}</b><small>{pf.compared ? `תוכנן ${ils(pf.planned)}, בפועל ${ils(pf.plannedActual)}` : "אין עסקאות להשוואה"}</small></div>
        </div>
      </section>

      <div className="perf__grid">
        <section className="biz__block">
          <h2>הכנסות והוצאות</h2>
          <dl className="perf__pl">
            <div><dt>מכירות</dt><dd className="num">{ils(pf.revenue)}</dd></div>
            <div><dt>קניית הרכבים</dt><dd className="num">−{ils(pf.purchases)}</dd></div>
            <div><dt>הכנה ותיקונים</dt><dd className="num">−{ils(pf.prep)}</dd></div>
            <div className="perf__sub"><dt>רווח מהעסקאות (לפני מס)</dt><dd className="num">{ils(pf.profit)}</dd></div>
            <div><dt>הוצאות קבועות בפועל ({monthsTxt(pf.months)})</dt><dd className="num">−{ils(pf.fixedActual)}</dd></div>
            <div className={`perf__total ${pf.net < 0 ? "neg" : ""}`}><dt>תוצאה אחרי הוצאות קבועות</dt><dd className="num">{signed(pf.net)}</dd></div>
          </dl>
          <p className="muted small">
            {pf.allocated !== null
              ? <>לשם השוואה: לפי תקורה לרכב שהוגדרה, העסקאות ״נשאו״ {ils(pf.allocated)} מההוצאות הקבועות ({pf.allocationGap! >= 0 ? `${ils(pf.allocationGap!)} יותר` : `${ils(-pf.allocationGap!)} פחות`} מבפועל). הסכום הזה לא מנוכה שוב, כדי שאותה הוצאה לא תיספר פעמיים.</>
              : "ההוצאות הקבועות מחושבות מההגדרות למטה (סכום חודשי כפול מספר החודשים). אין מס, מע״מ או הוצאות שלא הוזנו."}
          </p>
        </section>

        <section className="biz__block">
          <h2>יעדים</h2>
          <ul className="perf__goals">
            {pf.goals.map((g) => {
              const fmt = (v: number) => (g.unit === "ils" ? ils(v) : g.unit === "days" ? `${v} ימים` : `${v}`);
              const ratio = g.actual === null ? 0 : g.unit === "days" ? Math.min(1, g.target / Math.max(1, g.actual)) : Math.min(1, g.actual / g.target);
              return (
                <li key={g.key} className={g.ok === null ? "" : g.ok ? "is-ok" : "is-miss"}>
                  <div><b>{g.label}</b><span className="num">{g.actual === null ? "אין עדיין נתון" : fmt(g.actual)} <span className="muted">/ יעד {fmt(g.target)}{g.isDefault ? " (ברירת מחדל)" : ""}</span></span></div>
                  <span className="perf__bar" aria-hidden><i style={{ width: `${Math.round(ratio * 100)}%` }} /></span>
                </li>
              );
            })}
          </ul>
          <p className="muted small">היעדים נקבעים בהגדרות למטה. {pf.goals.some((g) => g.key === "sales") ? "" : "מלאי ״כמה רכבים אתם מוכרים בחודש״ כדי לעקוב גם אחרי קצב המכירות."}</p>
        </section>
      </div>

      <section className="biz__block perf__ai">
        <h2>✦ ניתוח</h2>
        <ul>{tips.map((t, i) => <li key={i}>{t}</li>)}</ul>
        <p className="muted small">מחושב במערכת מהעסקאות שלך. ההמלצות הן הצעות בלבד: שום הגדרה לא משתנה בלי שתשני אותה. <Link href="/dealer/agent" className="textlink">לשאול את העוזר</Link></p>
      </section>

      <section className="biz__block">
        <h2>היסטוריית עסקאות</h2>
        {pf.deals.length ? (
          <div className="table-scroll">
            <table className="mkt__table">
              <thead><tr><th>רכב</th><th>נקנה</th><th>נמכר</th><th>ימים</th><th>קנייה</th><th>הכנה</th><th>מכירה</th><th>רווח</th><th>מול תחזית</th><th>מקור הקונה</th><th></th></tr></thead>
              <tbody>
                {pf.deals.map((d) => (
                  <tr key={d.id}>
                    <td><Link href={`/dealer/inventory?car=${d.id}`} className="textlink">{d.title}</Link></td>
                    <td className="num">{dt(d.boughtAt)}</td><td className="num">{dt(d.soldAt)}</td><td className="num">{d.days ?? "—"}</td>
                    <td className="num">{ils(d.buy)}</td><td className="num">{ils(d.prep)}</td><td className="num">{ils(d.sale)}</td>
                    <td className={`num ${d.profit < 0 ? "neg" : ""}`}><b>{ils(d.profit)}</b></td>
                    <td className={`num ${d.gap !== null && d.gap < 0 ? "neg" : ""}`}>{d.gap === null ? "—" : signed(d.gap)}</td>
                    <td>{d.channel ? LEAD_CHANNEL_HE[d.channel as keyof typeof LEAD_CHANNEL_HE] ?? d.channel : <span className="muted">לא תועד</span>}</td>
                    <td>{d.flags.map((f) => <span key={f} className="flag">{f}</span>)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <p className="muted">אין מכירות בתקופה הזו.</p>}
      </section>

      <div className="perf__grid">
        <section className="biz__block">
          <h2>רווחיות לפי דגם</h2>
          {pf.byModel.length ? (
            <table className="mkt__table mkt__table--small">
              <thead><tr><th>דגם</th><th>נמכרו</th><th>רווח ממוצע</th><th>ימים בממוצע</th></tr></thead>
              <tbody>{pf.byModel.map((m) => <tr key={m.name}><td>{m.name}</td><td className="num">{m.n}</td><td className={`num ${m.avgProfit < 0 ? "neg" : ""}`}>{ils(m.avgProfit)}</td><td className="num">{m.avgDays ?? "—"}</td></tr>)}</tbody>
            </table>
          ) : <p className="muted">אין נתונים.</p>}
        </section>
        <section className="biz__block">
          <h2>ערוצי פרסום ומכירות</h2>
          {pf.channels.length ? (
            <table className="mkt__table mkt__table--small">
              <thead><tr><th>ערוץ</th><th>פניות</th><th>מכירות</th><th>רווח מהן</th></tr></thead>
              <tbody>{pf.channels.map((c) => <tr key={c.channel}><td>{c.label}</td><td className="num">{c.leads}</td><td className="num">{c.won}</td><td className="num">{c.won ? ils(c.profit) : "—"}</td></tr>)}</tbody>
            </table>
          ) : <p className="muted">אין פניות בתקופה הזו.</p>}
          <p className="muted small">מכירה נזקפת לערוץ של הליד שסומן ״נסגר״ על אותו רכב.</p>
        </section>
      </div>
    </>
  );
}
