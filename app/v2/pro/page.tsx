"use client";
import Link from "next/link";
import { Icon } from "@/components/v2/icons";
import { useAi } from "@/components/v2/ProShell";
import { CARS, DEALS, LEADS, carById, doneTasks, expected, gapPct, gross, ils, invested, realized } from "@/components/v2/sample";

export default function Overview() {
  const ai = useAi();
  const stock = CARS.filter((c) => c.status !== "sold");
  const capital = stock.reduce((s, c) => s + invested(c), 0);
  const inPrep = CARS.filter((c) => c.status === "prep").length;
  const live = CARS.filter((c) => c.status === "published").length;
  const openLeads = LEADS.filter((l) => ["new", "contacted", "meeting"].includes(l.status)).length;
  const realizedMonth = CARS.filter((c) => c.status === "sold").reduce((s, c) => s + realized(c), 0);
  const openTasks = stock.reduce((s, c) => s + c.tasks.length - doneTasks(c), 0);
  const newLeads = LEADS.filter((l) => l.status === "new");
  const due = LEADS.filter((l) => l.overdue);
  const ready = CARS.filter((c) => c.status === "ready");

  return (
    <main className="workspace">
      <div className="ws-head">
        <div><h1>בוקר טוב, מגרש הדגמה</h1><p>יום שלישי, 2 בדצמבר · מה דורש טיפול היום</p></div>
        <div className="ws-head__actions">
          <Link href="/v2/pro/inventory?add=1" className="b"><Icon name="plus" size="sm" />הוספת רכב</Link>
          <Link href="/v2/pro/hunt" className="b b--acc"><Icon name="target" size="sm" />מציאת עסקה</Link>
        </div>
      </div>

      <section className="stats" aria-label="נתוני העסק">
        <div className="stat"><span className="stat__label"><Icon name="wallet" size="sm" />הון במלאי</span><b className="stat__value money">{ils(capital)}</b><span className="stat__sub">{stock.length} רכבים · קנייה + הכנה</span></div>
        <div className="stat"><span className="stat__label"><Icon name="wrench" size="sm" />בהכנה</span><b className="stat__value num">{inPrep}</b><span className="stat__sub">{openTasks} משימות פתוחות</span></div>
        <div className="stat"><span className="stat__label"><Icon name="tag" size="sm" />מודעות פעילות</span><b className="stat__value num">{live}</b><span className="stat__sub">{ready.length} ממתינים לפרסום</span></div>
        <div className="stat"><span className="stat__label"><Icon name="sales" size="sm" />לידים פתוחים</span><b className="stat__value num">{openLeads}</b><span className="stat__sub">{newLeads.length} חדשים</span></div>
        <div className="stat"><span className="stat__label"><Icon name="trend" size="sm" />רווח בפועל החודש</span><b className="stat__value money pos">{ils(realizedMonth)}</b><span className="stat__sub">2 רכבים נמכרו</span></div>
      </section>

      <div className="ov-grid">
        <div style={{ display: "grid", gap: 18 }}>
          <section className="panel">
            <div className="panel__head"><h2>דורש טיפול</h2><span className="badge badge--acc">{newLeads.length + due.length + ready.length + inPrep}</span></div>
            <div className="attn">
              {newLeads.map((l) => (
                <Link key={l.id} href="/v2/pro/sales"><span className="attn__ic attn__ic--acc"><Icon name="sales" size="sm" /></span>
                  <div><strong>פנייה חדשה מ{l.name}</strong><span>{carById(l.car).make} {carById(l.car).model} · {l.received}</span></div><Icon name="chevL" size="sm" className="chev" /></Link>
              ))}
              {due.map((l) => (
                <Link key={l.id} href="/v2/pro/sales"><span className="attn__ic"><Icon name="clock" size="sm" /></span>
                  <div><strong>לחזור ל{l.name} היום</strong><span>{l.note}</span></div><Icon name="chevL" size="sm" className="chev" /></Link>
              ))}
              {ready.map((c) => (
                <Link key={c.id} href="/v2/pro/inventory"><span className="attn__ic"><Icon name="tag" size="sm" /></span>
                  <div><strong>{c.make} {c.model} מוכן לפרסום</strong><span>כל משימות ההכנה הושלמו</span></div><Icon name="chevL" size="sm" className="chev" /></Link>
              ))}
              <Link href="/v2/pro/inventory"><span className="attn__ic"><Icon name="wrench" size="sm" /></span>
                <div><strong>{inPrep} רכבים בהכנה</strong><span>{openTasks} משימות פתוחות · טסט, צבע וטיפול</span></div><Icon name="chevL" size="sm" className="chev" /></Link>
            </div>
          </section>

          <section className="panel panel--flush">
            <div className="panel__head"><h2>הזדמנויות רלוונטיות</h2><Link href="/v2/pro/hunt" className="link">לכל העסקאות<Icon name="chevL" size="sm" /></Link></div>
            <div className="table-wrap">
              <table className="t">
                <thead><tr><th>רכב</th><th className="end">מבוקש</th><th className="end">שווי שוק</th><th className="end">פער גולמי</th><th></th></tr></thead>
                <tbody>
                  {DEALS.slice(0, 4).map((d) => (
                    <tr key={d.id}>
                      <td><div className="carcell"><span className="thumb"><img src={d.img} alt="" /></span><div><strong>{d.make} {d.model}</strong><span>{d.year} · {d.ago}</span></div></div></td>
                      <td className="end money">{ils(d.ask)}</td><td className="end money muted">{ils(d.market)}</td>
                      <td className="end"><b className="money pos">{ils(gross(d))}</b> <span className="dim small">({gapPct(d)}%)</span></td>
                      <td className="end"><Link href={`/v2/pro/analysis?id=${d.id}`} className="b b--sm">ניתוח</Link></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>

        <div style={{ display: "grid", gap: 18 }}>
          <section className="panel">
            <div className="panel__head"><h2>פעולות מהירות</h2></div>
            <div className="panel__body quick">
              <Link href="/v2/pro/hunt"><Icon name="target" />מציאת עסקה</Link>
              <Link href="/v2/pro/analysis"><Icon name="calc" />ניתוח רכב</Link>
              <Link href="/v2/pro/inventory"><Icon name="plus" />הוספת רכב</Link>
              <Link href="/v2/pro/sales"><Icon name="sales" />לידים חדשים</Link>
              <a href="#" onClick={(e) => { e.preventDefault(); ai.show("סקירה כללית"); }}><Icon name="ai" />שאל את AutoMoto AI</a>
            </div>
          </section>
          <section className="panel">
            <div className="panel__head"><h2>המלאי במבט אחד</h2><Link href="/v2/pro/inventory" className="link">למלאי<Icon name="chevL" size="sm" /></Link></div>
            <div className="attn">
              {CARS.filter((c) => c.status !== "sold").map((c) => (
                <Link key={c.id} href="/v2/pro/inventory"><span className="thumb"><img src={c.img} alt="" /></span>
                  <div><strong>{c.make} {c.model} {c.year}</strong><span>{doneTasks(c)}/{c.tasks.length} משימות · השקעה {ils(invested(c))}</span></div>
                  <b className="money pos small">{ils(expected(c))}</b></Link>
              ))}
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
