"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { Icon } from "@/components/v2/icons";
import { useAi } from "@/components/v2/ProShell";
import { DEALS, ils, km } from "@/components/v2/sample";
import { computeFlip } from "@/lib/flip";

const n = (v: string) => { const x = parseInt(v.replace(/[^\d]/g, ""), 10); return Number.isFinite(x) ? x : 0; };
const f = (v: number) => (v ? v.toLocaleString("he-IL") : "");

function MoneyInput({ value, onChange, label }: { value: number; onChange: (v: number) => void; label: string }) {
  return <input className="input input--money" aria-label={label} inputMode="numeric" value={f(value)} onChange={(e) => onChange(n(e.target.value))} />;
}

function Analysis() {
  const ai = useAi();
  const id = useSearchParams().get("id");
  const d = DEALS.find((x) => x.id === id) ?? DEALS[0];
  const [tab, setTab] = useState<"deal" | "market">("deal");
  const [sale, setSale] = useState(Math.round((d.market * 0.97) / 100) * 100);
  const [ask, setAsk] = useState(d.ask);
  const [costs, setCosts] = useState({ prep: 1100, mech: 900, transport: 300, other: 200, reserve: 500 });
  const [target, setTarget] = useState(5000);
  const items = Object.entries(costs).map(([key, amount]) => ({ key, label: key, amount }));
  // Same deterministic formula as the live calculator (lib/flip): max buy = sale − costs − target profit.
  const r = computeFlip(sale, items, target, ask);
  const investment = ask + r.costs;
  const profit = r.profitAtAsk ?? 0;
  const roi = investment ? Math.round((profit / investment) * 100) : 0;
  const parts = [{ c: "var(--s3)", v: ask, l: "רכישה" }, { c: "var(--acc)", v: r.costs, l: "הוצאות" }, { c: profit >= 0 ? "var(--pos)" : "var(--neg)", v: Math.max(0, profit), l: "רווח" }];
  const setCost = (k: keyof typeof costs) => (v: number) => setCosts({ ...costs, [k]: v });

  return (
    <main className="workspace">
      <div className="ws-head">
        <div><h1>ניתוח עסקה</h1><p>שווי שוק, עלויות ורווח, במסך אחד. מכאן הרכב עובר למלאי בלי להקליד שוב.</p></div>
        <div className="ws-head__actions">
          <button className="b" onClick={() => ai.show(`ניתוח עסקה · ${d.make} ${d.model} ${d.year}`)}><Icon name="ai" size="sm" className="acc" />סכם את העסקה</button>
        </div>
      </div>

      <div className="tabs" role="tablist">
        <button role="tab" aria-selected={tab === "deal"} onClick={() => setTab("deal")}><Icon name="calc" size="sm" />ניתוח פיננסי</button>
        <button role="tab" aria-selected={tab === "market"} onClick={() => setTab("market")}><Icon name="trend" size="sm" />השוואת שוק</button>
      </div>

      <div className="an-grid">
        <div className="an-col">
          <section className="panel">
            <div className="panel__head"><h2>פרטי הרכב</h2><a className="link" href="#"><Icon name="external" size="sm" />למודעה המקורית · {d.source}</a></div>
            <div className="panel__body an-vehicle">
              <img src={d.img} alt="" />
              <div>
                <h2>{d.make} {d.model} {d.year}</h2>
                <div className="an-specs"><span>{km(d.km)}</span><span>יד {d.hand}</span><span>{d.city}</span><span>אוטומטית</span><span className="fresh"><i className="dot" />עודכן {d.ago}</span></div>
                <div className="grid3" style={{ marginTop: 12 }}>
                  <label className="field"><span>שנתון</span><input className="input" defaultValue={d.year} /></label>
                  <label className="field"><span>ק״מ</span><input className="input input--money" defaultValue={d.km.toLocaleString("he-IL")} /></label>
                  <label className="field"><span>יד</span><input className="input" defaultValue={d.hand} /></label>
                </div>
              </div>
            </div>
          </section>

          {tab === "deal" ? (
            <section className="panel">
              <div className="panel__head"><h2>נתוני העסקה</h2><span className="small dim">כל שינוי מתעדכן מיד בסיכום</span></div>
              <div className="panel__body" style={{ display: "grid", gap: 16 }}>
                <div className="grid2">
                  <label className="field"><span>מחיר מבוקש</span><MoneyInput label="מחיר מבוקש" value={ask} onChange={setAsk} /></label>
                  <label className="field"><span>מחיר מכירה צפוי (שמרני)</span><MoneyInput label="מחיר מכירה צפוי" value={sale} onChange={setSale} /></label>
                </div>
                <div>
                  <div className="small muted" style={{ marginBottom: 8 }}>הוצאות</div>
                  <div className="cost-rows">
                    {([["prep", "הכנה (צבע, ניקוי, פוליש)", "wrench"], ["mech", "מכונאות וטסט", "settings"], ["transport", "הובלה והעברת בעלות", "car"], ["other", "הוצאות נוספות (פרסום)", "tag"], ["reserve", "רזרבת סיכון", "shield"]] as const).map(([k, label, ic]) => (
                      <div key={k} className="cost-row"><label><Icon name={ic} size="sm" />{label}</label><MoneyInput label={label} value={costs[k]} onChange={setCost(k)} /></div>
                    ))}
                  </div>
                </div>
                <div className="grid2">
                  <label className="field"><span>יעד רווח</span><MoneyInput label="יעד רווח" value={target} onChange={setTarget} /></label>
                  <div className="field"><span>יעד מהיר</span><div className="chips">{[3000, 5000, 8000].map((v) => <button key={v} className="chip" aria-pressed={target === v} onClick={() => setTarget(v)}>{ils(v)}</button>)}</div></div>
                </div>
              </div>
            </section>
          ) : (
            <section className="panel">
              <div className="panel__head"><h2>השוואת שוק</h2><span className="small dim">לפי 42 רכבים דומים · שנתון ±2 · עודכן לפני 12 דק׳</span></div>
              <div className="panel__body" style={{ display: "grid", gap: 14 }}>
                <div className="grid3">
                  <div className="stat"><span className="stat__label">הערכת שווי</span><b className="stat__value money acc">{ils(d.market)}</b></div>
                  <div className="stat"><span className="stat__label">טווח מחירים מבוקשים</span><b className="stat__value money" style={{ fontSize: 18 }}>{ils(d.market * 0.9)} – {ils(d.market * 1.07)}</b></div>
                  <div className="stat"><span className="stat__label">קצב מכירה</span><b className="stat__value pos" style={{ fontSize: 18 }}>נמכר מהר</b><span className="stat__sub">מודעה דומה: 9 ימים בממוצע</span></div>
                </div>
                <div>
                  <div className="mkt-chart" aria-label="פיזור מחירים">{[3, 6, 9, 14, 11, 8, 5, 3, 2].map((h, i) => <i key={i} className={i === 4 ? "on" : ""} style={{ height: `${h * 7}%` }} />)}</div>
                  <div className="mkt-axis"><span className="money">{ils(d.market * 0.8)}</span><span className="money">{ils(d.market)}</span><span className="money">{ils(d.market * 1.2)}</span></div>
                </div>
                <div className="table-wrap">
                  <table className="t">
                    <thead><tr><th>רכב דומה</th><th>ק״מ</th><th>יד</th><th>ימים באוויר</th><th className="end">מחיר</th></tr></thead>
                    <tbody>
                      {[[d.year, d.km - 12000, 2, 6, d.market * 1.02], [d.year + 1, d.km - 30000, 1, 14, d.market * 1.09], [d.year, d.km + 15000, 2, 4, d.market * 0.95], [d.year - 1, d.km + 22000, 3, 21, d.market * 0.9]].map((c, i) => (
                        <tr key={i}><td>{d.make} {d.model} {c[0]}</td><td className="num muted">{Math.round(c[1]).toLocaleString("he-IL")}</td><td className="num">{c[2]}</td><td className="num muted">{c[3]}</td><td className="end money">{ils(c[4])}</td></tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <span className="small dim">מקורות: יד2, Facebook Marketplace, Carwiz, freesbe. שווי השוק מחושב מרכבים דומים שבאוויר עכשיו.</span>
              </div>
            </section>
          )}
        </div>

        <aside className="panel summary" aria-label="סיכום פיננסי">
          <div className="summary__hero"><span>מחיר רכישה מקסימלי</span><b className="money">{ils(r.maxBuy)}</b><span className="small">כדי להשאיר רווח של {ils(target)}</span></div>
          <div className="summary__rows">
            <div className="summary__row"><span>מחיר מבוקש</span><b className="money">{ils(ask)}</b></div>
            <div className="summary__row"><span>סך הוצאות</span><b className="money">{ils(r.costs)}</b></div>
            <div className="summary__row summary__row--total"><span>סך השקעה</span><b className="money">{ils(investment)}</b></div>
            <div className="summary__row"><span>מחיר מכירה צפוי</span><b className="money">{ils(sale)}</b></div>
            <div className="summary__row summary__row--total"><span>רווח צפוי במחיר המבוקש</span><b className={`money ${profit >= 0 ? "pos" : "neg"}`}>{ils(profit)}</b></div>
            <div className="summary__row"><span>תשואה על ההשקעה</span><b className={`num ${roi >= 0 ? "pos" : "neg"}`}>{roi}%</b></div>
          </div>
          <div className="breakdown" aria-hidden>{parts.map((p) => <i key={p.l} style={{ background: p.c, flexGrow: Math.max(1, p.v) }} />)}</div>
          <div className="legend">{parts.map((p) => <span key={p.l}><i style={{ background: p.c }} />{p.l}</span>)}</div>
          {r.gapToAsk! > 0
            ? <div className="panel__body" style={{ paddingTop: 0 }}><span className="badge badge--neg">המבוקש גבוה ב־{ils(r.gapToAsk!)} מהמקסימום</span></div>
            : <div className="panel__body" style={{ paddingTop: 0 }}><span className="badge badge--pos"><Icon name="check" size="sm" />העסקה עומדת ביעד</span></div>}
          <div className="summary__actions">
            <Link href="/v2/pro/inventory" className="b b--acc b--block"><Icon name="plus" size="sm" />העברה למלאי</Link>
            <button className="b b--block"><Icon name="save" size="sm" />שמירת ניתוח</button>
          </div>
        </aside>
      </div>
    </main>
  );
}

export default function Page() {
  return <Suspense><Analysis /></Suspense>;
}
