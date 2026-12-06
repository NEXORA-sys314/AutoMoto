import type { Metadata } from "next";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import MarketChart from "@/components/MarketChart";
import ValueCalculator from "@/components/ValueCalculator";
import ChatWidget from "@/components/ChatWidget";
import { getPool } from "@/lib/pool";
import { computeInsights } from "@/lib/insights";
import { makeModelIndex } from "@/lib/valuation";
import { withPriceList } from "@/lib/priceList";
import { ils, makeHe } from "@/lib/i18n";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "מחשבון שווי רכב — כמה שווה הרכב שלך?",
  description: "מחשבון שווי רכב חינמי: מזינים יצרן, דגם, שנה, קילומטראז׳ ויד ומקבלים מחיר פרסום מומלץ לפי רכבים דומים שמוצעים עכשיו למכירה, עם גרף שמראה איפה הרכב עומד ביחס לשוק.",
  alternates: { canonical: "/market" },
};

export default async function MarketPage() {
  const pool = await getPool();
  const ins = computeInsights(pool);
  const maxMakeDiscount = Math.max(...ins.bestMakes.map((m) => m.avgDiscountPct), 1);
  const index = withPriceList(makeModelIndex(pool.filter((l) => !l.id.startsWith("demo-")).length >= 20 ? pool.filter((l) => !l.id.startsWith("demo-")) : pool));
  return (
    <>
      <Header solid />
      <div className="page-head">
        <div className="container">
          <div className="crumbs"><a href="/">דף הבית</a> / שווי רכב</div>
          <h1>כמה שווה הרכב שלך?</h1>
          <p>מזינים את פרטי הרכב ומקבלים שווי שוק מוערך, לפי רכבים דומים שמוצעים כרגע למכירה.</p>
        </div>
      </div>
      <section className="section" style={{ paddingBlock: 40 }}>
        <div className="container"><ValueCalculator index={index} /></div>
      </section>
      <section className="section intel-section">
        <div className="container">
          <div className="section__head">
            <div>
              <span className="kicker">מודיעין שוק</span>
              <h2>מה קורה בשוק עכשיו</h2>
              <p className="section__lead">כל מודעה מושווית לרכבים דומים: אותו דגם, שנתון קרוב, ותיקון לפי קילומטראז׳ וידיים.</p>
            </div>
          </div>
          <div className="intel intel--light">
            <div className="intel__stats">
              <div className="stat">
                <div className="stat__label">עסקאות אטרקטיביות שנמצאו השבוע</div>
                <div className="stat__value stat__value--orange num">{ins.dealsThisWeek}</div>
                <div className="stat__foot">רכבים שמתומחרים לפחות 4% מתחת לשוק</div>
              </div>
              <div className="stat">
                <div className="stat__label">חיסכון פוטנציאלי ממוצע</div>
                <div className="stat__value num">{ils(ins.avgSavings)}</div>
                <div className="stat__foot">{ins.avgSavingsPct.toFixed(1)}% מתחת לשווי השוק המוערך</div>
              </div>
              <div className="stat">
                <div className="stat__label">מודעות שנותחו</div>
                <div className="stat__value num">{ins.totalListings}<small>מודעות</small></div>
                <div className="stat__foot">יד2 · Marketplace · וואטסאפ</div>
              </div>
            </div>
            <div className="intel__right">
              <div className="panel">
                <h3>מחיר מבוקש מול שווי שוק</h3>
                <p className="panel__sub">ממוצע לפי יצרן, בשקלים</p>
                <MarketChart data={ins.chart} compact />
              </div>
              <div className="panel">
                <h3>היצרנים עם ההזדמנויות הטובות ביותר</h3>
                <p className="panel__sub">פער ממוצע מתחת לשווי השוק</p>
                <ol className="makes-list">
                  {ins.bestMakes.map((m, i) => (
                    <li key={m.make}>
                      <span className="rank num">{String(i + 1).padStart(2, "0")}</span>
                      <span>{makeHe(m.make)}</span>
                      <span className="bar"><i style={{ width: `${Math.max(4, (m.avgDiscountPct / maxMakeDiscount) * 100)}%` }} /></span>
                      <span className="val num">{m.avgDiscountPct.toFixed(1)}%</span>
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          </div>
        </div>
      </section>
      <Footer />
      <ChatWidget />
    </>
  );
}
