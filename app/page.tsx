import Link from "next/link";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SearchPanel from "@/components/SearchPanel";
import DealCard from "@/components/DealCard";
import MarketChart from "@/components/MarketChart";
import AlertsForm from "@/components/AlertsForm";
import ChatWidget from "@/components/ChatWidget";
import CarImage from "@/components/CarImage";
import HeroChat from "@/components/HeroChat";
import PersonalDeals from "@/components/PersonalDeals";
import { ArrowLeft, Chat, Check, Handshake, Scale, Search } from "@/components/Icons";
import { getPool } from "@/lib/pool";
import { computeInsights } from "@/lib/insights";
import { rankListings } from "@/lib/scoring";
import { CATEGORIES, categoryPrefs } from "@/lib/categories";
import { CATEGORY_IMAGE, HERO_IMAGE } from "@/lib/images";
import { ils, makeHe } from "@/lib/i18n";

export const dynamic = "force-dynamic";

export default async function Home() {
  const pool = await getPool();
  const demo = pool.some((l) => l.id.startsWith("demo-"));
  const ins = computeInsights(pool);
  const catCounts = Object.fromEntries(CATEGORIES.map((c) => [c.id, rankListings(pool, categoryPrefs(c.id), 1000).length]));
  const maxMakeDiscount = Math.max(...ins.bestMakes.map((m) => m.avgDiscountPct), 1);

  return (
    <>
      <Header />

      {/* Hero */}
      <section className="hero">
        <div className="hero__media"><CarImage src={HERO_IMAGE} alt="" eager /></div>
        <div className="container hero__in">
          <div className="reveal">
            <span className="eyebrow"><i /> {ins.dealsThisWeek} עסקאות חדשות מתחת לשוק השבוע</span>
            <h1>העסקה הבאה שלך<br /><em>על גלגלים</em></h1>
            <p className="hero__lead">אנחנו סורקים מודעות מיד2, Marketplace וקבוצות וואטסאפ ומשווים כל מחיר לשווי השוק האמיתי. פשוט ספרו לעוזר החכם מה אתם צריכים, והוא ימצא לכם את העסקה.</p>
            <div className="hero__ctas">
              <Link href="/search" className="btn btn--primary btn--lg">מצאתי את הרכב שלי</Link>
              <Link href="/chat" className="btn btn--ghost-light btn--lg"><Chat /> דברו עם העוזר החכם</Link>
            </div>
            <div className="hero__trust">
              <div><strong className="num">{ins.totalListings.toLocaleString("he-IL")}</strong><span>מודעות פעילות</span></div>
              <div><strong className="num">{ils(ins.avgSavings)}</strong><span>חיסכון ממוצע בעסקה טובה</span></div>
              <div><strong>3</strong><span>מקורות במקום אחד</span></div>
            </div>
          </div>
          <div className="reveal" style={{ animationDelay: ".15s" }}><HeroChat /></div>
        </div>
      </section>

      {/* Search */}
      <div className="container search-wrap"><SearchPanel /></div>

      <PersonalDeals />

      {/* Hot deals */}
      <section className="section" id="deals">
        <div className="container">
          <div className="section__head">
            <div>
              <span className="kicker">{demo ? "דוגמאות להמחשה · נבחרו על ידי מנוע ההשוואה" : "נבחרו על ידי מנוע ההשוואה, מתעדכן כל כמה דקות"}</span>
              <h2>עסקאות חמות</h2>
              <p className="section__lead">הרכבים עם הפער הגדול ביותר בין המחיר המבוקש לשווי השוק — עכשיו.</p>
            </div>
            <Link href="/search?sort=deal" className="link-arrow">לכל העסקאות <ArrowLeft /></Link>
          </div>
          <div className="deals-grid">
            {ins.hotDeals.map((s) => <DealCard key={s.listing.id} s={s} />)}
          </div>
        </div>
      </section>

      {/* Intelligence */}
      <section className="section section--navy" id="intel">
        <div className="container">
          <div className="section__head">
            <div>
              <span className="kicker">מודיעין שוק</span>
              <h2>אנחנו יודעים כמה הרכב באמת שווה</h2>
              <p className="section__lead">כל מודעה מושווית לרכבים דומים — אותו דגם, שנתון קרוב, תיקון לפי קילומטראז׳ וידיים — כדי לקבוע שווי שוק הוגן.</p>
            </div>
          </div>
          <div className="intel">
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
                <MarketChart data={ins.chart} />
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

      {/* Categories */}
      <section className="section">
        <div className="container">
          <div className="section__head">
            <div><span className="kicker">גלישה לפי סגנון</span><h2>מה מתאים לך?</h2></div>
          </div>
          <div className="cat-grid">
            {CATEGORIES.map((c) => (
              <Link key={c.id} href={`/search?cat=${c.id}`} className="cat-card">
                <CarImage src={CATEGORY_IMAGE[c.id]} alt="" />
                <div className="cat-card__body">
                  <div><h3>{c.title}</h3><p>{c.blurb}</p></div>
                  <span className="cat-card__count">{catCounts[c.id]} רכבים</span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="section section--soft" id="how">
        <div className="container">
          <div className="section__head"><div><span className="kicker">פשוט וחכם</span><h2>איך זה עובד</h2></div></div>
          <div className="steps">
            <div className="step"><span className="step__n">1</span><div className="step__ic"><Search size={26} /></div><h3>מחפשים או מדברים</h3><p>מסננים לפי תקציב והעדפות, או פשוט מספרים לעוזר החכם מה אתם צריכים, במילים שלכם.</p></div>
            <div className="step"><span className="step__n">2</span><div className="step__ic"><Scale /></div><h3>משווים</h3><p>כל רכב מוצג מול שווי השוק המוערך שלו, עם ציון עסקה ונקודות לבדיקה.</p></div>
            <div className="step"><span className="step__n">3</span><div className="step__ic"><Handshake /></div><h3>סוגרים עסקה</h3><p>יוצרים קשר עם המוכר ומגיעים למשא ומתן עם נתונים ביד.</p></div>
          </div>
        </div>
      </section>

      {/* Alerts */}
      <section className="section" id="alerts">
        <div className="container">
          <div className="alerts">
            <div>
              <span className="kicker" style={{ color: "var(--orange)" }}>התראות עסקה</span>
              <h2>אל תפספס את העסקה הבאה שלך</h2>
              <p>העסקאות הטובות נעלמות תוך שעות. הגדירו מה אתם מחפשים ונשלח לכם התראה ברגע שעולה רכב מתחת לשווי השוק.</p>
              <ul className="alerts__perks">
                <li><Check /> התראה מיידית על רכבים מתחת לשוק</li>
                <li><Check /> סריקה של יד2, Marketplace וקבוצות וואטסאפ</li>
                <li><Check /> חינם, בלי התחייבות</li>
              </ul>
            </div>
            <AlertsForm />
          </div>
        </div>
      </section>

      <Footer />
      <ChatWidget />
    </>
  );
}
