"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabaseBrowser";
import { ils, kmFmt, makeHe } from "@/lib/i18n";
import { canonKey } from "@/lib/carNames";
import { illustrativeTrend, type TrendPoint } from "@/lib/marketHistory";
import { expectedMaintenance, nearTermRisks } from "@/lib/repairs";
import {
  HIGH_SELL, MODEL_SORT_HE, hasProfile, headline, hostHe, inProfile, insights, isNew, makesOf, sortModels,
  type MarketData, type ModelRow, type ModelSort, type Profile,
} from "@/lib/marketOverview";
import { loadBusiness } from "./businessClient";

type Tab = "overview" | "models" | "makes" | "model";
const fmtDate = (iso: string) => new Date(iso).toLocaleDateString("he-IL", { day: "numeric", month: "numeric", year: "2-digit" });
const pctTxt = (v: number | null) => (v === null ? "—" : `${v > 0 ? "+" : ""}${v}%`);
const sellCls = (s: number) => (s >= HIGH_SELL ? "is-good" : s >= 50 ? "" : "is-warn");

export default function MarketHub({ data, demo, initial }: { data: MarketData; demo: boolean; initial?: { tab?: string; make?: string; model?: string } }) {
  const [tab, setTab] = useState<Tab>(initial?.model ? "model" : initial?.make ? "makes" : (["overview", "models", "makes"].includes(initial?.tab ?? "") ? (initial!.tab as Tab) : "overview"));
  const [profile, setProfile] = useState<Profile | null>(null);
  const [mine, setMine] = useState(false);
  const [make, setMake] = useState<string | null>(initial?.make ?? null);
  const [modelKey, setModelKey] = useState<string | null>(initial?.model ?? null);

  useEffect(() => {
    const sb = supabase();
    if (!sb) return;
    loadBusiness(sb).then((b) => { const p = b.settings.buy_box as Profile; if (hasProfile(p)) setProfile(p); }).catch(() => {});
  }, []);

  const active = mine && profile ? profile : null;
  const h = useMemo(() => headline(data, active, demo), [data, active, demo]);
  const all = useMemo(() => headline(data, null, demo), [data, demo]);
  const matching = useMemo(() => (profile ? headline(data, profile, demo).opps : null), [data, profile, demo]);
  const models = useMemo(() => (active ? data.models.filter((m) => inProfile(active, m)) : data.models), [data, active]);
  const tips = useMemo(() => insights(data, h, active, demo), [data, h, active, demo]);
  const mineQ = active ? "&mine=1" : "";

  // Keep the address in step, so a view can be shared and the back button works.
  useEffect(() => {
    const u = new URL(window.location.href);
    for (const k of ["tab", "make", "model"]) u.searchParams.delete(k);
    if (tab === "model" && modelKey) u.searchParams.set("model", modelKey);
    else if (tab === "makes" && make) u.searchParams.set("make", make);
    else if (tab !== "overview") u.searchParams.set("tab", tab);
    window.history.replaceState(null, "", u.pathname + u.search);
  }, [tab, make, modelKey]);

  const openModel = (k: string) => { setModelKey(k); setTab("model"); window.scrollTo({ top: 0 }); };
  const openMake = (m: string) => { setMake(m); setTab("makes"); window.scrollTo({ top: 0 }); };
  const model = modelKey ? data.models.find((m) => m.key === modelKey) : undefined;

  return (
    <div className="mkt">
      <div className="hunt__bar mkt__bar">
        <div>
          <h1>סקירת שוק</h1>
          <p className="muted">מה קורה עכשיו בשוק הרכב המשומש: הזדמנויות, מחירים, יצרנים ודגמים. כל המחירים הם מחירים מבוקשים במודעות, לא מחירי מכירה בפועל.</p>
        </div>
        <div className="mkt__scope" role="group" aria-label="איזה שוק להציג">
          <button type="button" className={`chip ${!mine ? "chip--on" : ""}`} aria-pressed={!mine} onClick={() => setMine(false)}>השוק הכללי</button>
          <button type="button" className={`chip ${mine ? "chip--on" : ""}`} aria-pressed={mine} onClick={() => setMine(true)}>השוק שלי</button>
        </div>
      </div>
      {mine && !profile && (
        <p className="mkt__note">עוד לא שמרת פרופיל קנייה. בציד עסקאות בוחרים יצרנים, דגמים, תקציב ושנים ולוחצים ״שמירת ההעדפות״, ואז ״השוק שלי״ מציג רק מה שמתאים לך. <Link href="/dealer" className="textlink">לציד עסקאות</Link></p>
      )}

      <nav className="mkt__tabs" aria-label="תצוגות">
        {([["overview", "סקירה"], ["models", "דגמים מובילים"], ["makes", "לפי יצרן"], ...(model ? [["model", `ניתוח ${model.model}`]] : [])] as [Tab, string][]).map(([k, l]) => (
          <button key={k} type="button" className={tab === k ? "on" : ""} aria-current={tab === k ? "page" : undefined} onClick={() => setTab(k)}>{l}</button>
        ))}
      </nav>

      {tab === "overview" && (
        <>
          <section className="mkt__hero">
            <div>
              <span className="mkt__kicker">הזדמנויות עכשיו{active ? " · בשוק שלי" : ""}</span>
              <strong className="mkt__big num">{h.opps.toLocaleString("he-IL")}</strong>
              <p>רכבים שמוצעים לפחות {active?.minGapPct ?? 7}% מתחת לשווי השוק המוערך</p>
              {matching !== null && !active && <p className="mkt__match"><b className="num">{matching.toLocaleString("he-IL")}</b> מהן מתאימות לפרופיל הקנייה שלך</p>}
              {active && <p className="mkt__match">מתוך <b className="num">{all.opps.toLocaleString("he-IL")}</b> בכל השוק</p>}
            </div>
            <Link href={`/dealer?from=market${mineQ}`} className="btn btn--accent">לציד עסקאות ←</Link>
          </section>

          <div className="mkt__tiles">
            <Tile label="מודעות חדשות (7 ימים)" value={h.newListings} foot={`${h.newOpps} מהן הזדמנויות`} href={`/dealer?only=new${mineQ}`} />
            <Tile label="מודעות עם הורדת מחיר" value={h.drops} foot={`${h.dropOpps} מהן הזדמנויות`} href={`/dealer?only=drop${mineQ}`} />
            <Tile label="הזדמנויות בסחירות גבוהה" value={h.highSell} foot={`מדד סחירות ${HIGH_SELL} ומעלה`} href={`/dealer?minSell=${HIGH_SELL}&sort=sell${mineQ}`} />
            <Tile label="שינוי במחירים המבוקשים (14 יום)" value={h.chgAvg === null ? "—" : pctTxt(h.chgAvg)} foot={`ממוצע של ${h.chgN.toLocaleString("he-IL")} מודעות ששינו מחיר`} href={`/dealer?only=drop${mineQ}`} />
          </div>

          <div className="mkt__grid">
            <section className="mkt__box">
              <h2>יצרנים לפי הזדמנויות</h2>
              <MakesRank models={models} onPick={openMake} />
            </section>
            <section className="mkt__box mkt__ai">
              <h2>✦ תובנות</h2>
              {tips.length ? (
                <ul>{tips.map((t, i) => <li key={i}>{t.href ? <Link href={t.href}>{t.text}</Link> : t.text}</li>)}</ul>
              ) : <p className="muted">אין כרגע ממצא בולט.</p>}
              <p className="muted mkt__small">מחושב במערכת מהנתונים שבמסך. <Link href="/dealer/agent" className="textlink">לשאול את העוזר</Link></p>
            </section>
          </div>

          <section className="mkt__box">
            <h2>מגמת מחיר מבוקש חציוני</h2>
            <Trend points={illustrativeTrend("market", data.median, data.total)} />
            <p className="mkt__illus">⚠ להמחשה בלבד: הנתון של היום אמיתי ({ils(data.median)} על {data.total.toLocaleString("he-IL")} מודעות), והקו שלפניו מדומה. היסטוריה אמיתית נאספת {data.since ? `מ־${fmtDate(data.since)}` : "מתחילת האיסוף"} ותחליף אותו כשיצטברו מספיק שבועות.</p>
          </section>
        </>
      )}

      {tab === "models" && <ModelsTable rows={models} onOpen={openModel} total={data.total} />}

      {tab === "makes" && (
        make ? (
          <>
            <button type="button" className="textlink mkt__back" onClick={() => setMake(null)}>→ כל היצרנים</button>
            <MakeHead make={make} models={models} mineQ={mineQ} />
            <ModelsTable rows={models.filter((m) => m.make === make)} onOpen={openModel} total={data.total} />
          </>
        ) : <MakesTable models={models} onPick={openMake} />
      )}

      {tab === "model" && model && <ModelView m={model} data={data} demo={demo} mineQ={mineQ} onMake={openMake} />}

      <Coverage data={data} demo={demo} />
    </div>
  );
}

function Tile({ label, value, foot, href }: { label: string; value: number | string; foot: string; href: string }) {
  return (
    <Link href={href} className="mkt__tile">
      <span>{label}</span>
      <strong className="num">{typeof value === "number" ? value.toLocaleString("he-IL") : value}</strong>
      <small>{foot} ←</small>
    </Link>
  );
}

function MakesRank({ models, onPick }: { models: ModelRow[]; onPick: (m: string) => void }) {
  const rows = makesOf(models).filter((m) => m.opps > 0).sort((a, b) => b.opps - a.opps).slice(0, 7);
  const top = Math.max(1, ...rows.map((r) => r.opps));
  if (!rows.length) return <p className="muted">אין כרגע הזדמנויות בטווח הזה.</p>;
  return (
    <ol className="makes-list">
      {rows.map((x, i) => (
        <li key={x.make}>
          <span className="rank num">{String(i + 1).padStart(2, "0")}</span>
          <button type="button" className="mkt__link" onClick={() => onPick(x.make)}>{makeHe(x.make)}</button>
          <span className="bar"><i style={{ width: `${Math.max(4, (x.opps / top) * 100)}%` }} /></span>
          <span className="val num">{x.opps}{x.gap !== null ? ` · ${x.gap}%` : ""}</span>
        </li>
      ))}
    </ol>
  );
}

function ModelsTable({ rows, onOpen, total }: { rows: ModelRow[]; onOpen: (k: string) => void; total: number }) {
  const [sort, setSort] = useState<ModelSort>("n");
  const [q, setQ] = useState("");
  const [shown, setShown] = useState(30);
  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return sortModels(rows.filter((r) => r.n >= 3 && (!s || r.model.toLowerCase().includes(s) || makeHe(r.make).includes(s) || r.make.toLowerCase().includes(s))), sort);
  }, [rows, sort, q]);
  return (
    <section className="mkt__box">
      <div className="mkt__tools">
        <label className="field field--inline"><span>מיון</span>
          <select value={sort} onChange={(e) => { setSort(e.target.value as ModelSort); setShown(30); }}>
            {(Object.keys(MODEL_SORT_HE) as ModelSort[]).map((k) => <option key={k} value={k}>{MODEL_SORT_HE[k]}</option>)}
          </select>
        </label>
        <input className="mkt__search" type="search" placeholder="חיפוש דגם או יצרן" value={q} onChange={(e) => setQ(e.target.value)} aria-label="חיפוש דגם או יצרן" />
      </div>
      <p className="muted mkt__small">דירוג לפי {total.toLocaleString("he-IL")} המודעות במאגר מכל היצרנים, לא נתוני מכירות ארציים. ״ביקוש משוער״ הוא שיעור המודעות שירדו מהאוויר ב־14 יום, ומודעה שירדה לא בהכרח נמכרה.</p>
      <div className="table-scroll">
        <table className="mkt__table">
          <thead><tr><th>#</th><th>דגם</th><th>מודעות</th><th>מחיר חציוני (טווח)</th><th>שנים</th><th>סחירות</th><th>ביקוש משוער</th><th>הזדמנויות</th><th>רווח חציוני</th><th>הורדות מחיר</th></tr></thead>
          <tbody>
            {list.slice(0, shown).map((r, i) => (
              <tr key={r.key} onClick={() => onOpen(r.key)} className="is-click">
                <td className="num">{i + 1}</td>
                <td><button type="button" className="mkt__link" onClick={(e) => { e.stopPropagation(); onOpen(r.key); }}><b>{r.model}</b></button> <span className="muted">{makeHe(r.make)}</span></td>
                <td className="num">{r.n.toLocaleString("he-IL")}</td>
                <td className="num">{ils(r.med)} <span className="muted">({ils(r.low)}–{ils(r.high)})</span></td>
                <td className="num">{r.yMin === r.yMax ? r.yMin : `${r.yMin}–${r.yMax}`}</td>
                <td><span className={`mkt__sell ${sellCls(r.sell)}`}>{r.sell}</span></td>
                <td className="num">{r.exitRate === null ? <span className="muted">אין עדיין</span> : `${r.exitRate}%`}</td>
                <td className="num">{r.opps || "—"}{r.gap !== null ? <span className="muted"> · {r.gap}%</span> : ""}</td>
                <td className="num">{r.net === null ? "—" : ils(r.net)}</td>
                <td className="num">{r.dropShare}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!list.length && <p className="muted">לא נמצאו דגמים.</p>}
      {list.length > shown && <button type="button" className="btn btn--ghost mkt__more" onClick={() => setShown((s) => s + 30)}>עוד דגמים ({list.length - shown})</button>}
    </section>
  );
}

function MakesTable({ models, onPick }: { models: ModelRow[]; onPick: (m: string) => void }) {
  const [sort, setSort] = useState<"n" | "opps" | "sell">("n");
  const rows = makesOf(models).filter((m) => m.n >= 5).sort((a, b) => (sort === "n" ? b.n - a.n : sort === "opps" ? b.opps - a.opps || b.n - a.n : b.sell - a.sell));
  return (
    <section className="mkt__box">
      <div className="mkt__tools">
        <label className="field field--inline"><span>מיון</span>
          <select value={sort} onChange={(e) => setSort(e.target.value as typeof sort)}>
            <option value="n">היצע</option><option value="opps">הזדמנויות</option><option value="sell">סחירות</option>
          </select>
        </label>
      </div>
      <div className="mkt__makes">
        {rows.map((m) => (
          <button key={m.make} type="button" className="mkt__make" onClick={() => onPick(m.make)}>
            <b>{makeHe(m.make)}</b>
            <span><span className="num">{m.n.toLocaleString("he-IL")}</span> מודעות · {m.models} דגמים</span>
            <span>{m.opps ? <><b className="num">{m.opps}</b> הזדמנויות{m.gap !== null ? ` · ${m.gap}% מתחת` : ""}</> : "אין הזדמנויות כרגע"}</span>
            <span>סחירות ממוצעת <b className="num">{m.sell}</b></span>
          </button>
        ))}
      </div>
    </section>
  );
}

function MakeHead({ make, models, mineQ }: { make: string; models: ModelRow[]; mineQ: string }) {
  const m = makesOf(models).find((x) => x.make === make);
  if (!m) return <p className="muted">אין מודעות של {makeHe(make)} בתצוגה הזו.</p>;
  return (
    <div className="mkt__head">
      <h2>{makeHe(make)}</h2>
      <dl className="mkt__kpis">
        <div><dt>מודעות</dt><dd className="num">{m.n.toLocaleString("he-IL")}</dd></div>
        <div><dt>דגמים</dt><dd className="num">{m.models}</dd></div>
        <div><dt>הזדמנויות</dt><dd className="num">{m.opps}</dd></div>
        <div><dt>רווח חציוני בהזדמנויות</dt><dd className="num">{m.net === null ? "—" : ils(m.net)}</dd></div>
      </dl>
      {m.opps > 0 && <Link href={`/dealer?makes=${encodeURIComponent(make)}${mineQ}`} className="textlink">להזדמנויות של {makeHe(make)} ←</Link>}
    </div>
  );
}

function ModelView({ m, data, demo, mineQ, onMake }: { m: ModelRow; data: MarketData; demo: boolean; mineQ: string; onMake: (x: string) => void }) {
  const now = new Date();
  const opps = data.opps.filter((o) => (demo ? o.img : !o.sample) && canonKey(o) === m.key).sort((a, b) => b.net - a.net);
  const midYear = Math.round((m.yMin + m.yMax) / 2);
  const typical = { make: m.make, model: m.model, year: m.years?.length ? m.years.reduce((a, b) => (b.n > a.n ? b : a)).y : midYear, km: m.kmMed };
  const risks = nearTermRisks(typical, now);
  const maint = expectedMaintenance(typical, [], now);
  const topYear = Math.max(1, ...(m.years ?? []).map((y) => y.high));
  return (
    <>
      <div className="mkt__head">
        <h2>{makeHe(m.make)} {m.model}</h2>
        <button type="button" className="textlink" onClick={() => onMake(m.make)}>כל הדגמים של {makeHe(m.make)}</button>
        <dl className="mkt__kpis">
          <div><dt>מודעות עכשיו</dt><dd className="num">{m.n}</dd></div>
          <div><dt>מחיר חציוני</dt><dd className="num">{ils(m.med)}</dd></div>
          <div><dt>טווח (רבע תחתון–עליון)</dt><dd className="num">{ils(m.low)}–{ils(m.high)}</dd></div>
          <div><dt>מדד סחירות</dt><dd><span className={`mkt__sell ${sellCls(m.sell)}`}>{m.sell}</span></dd></div>
          <div><dt>ביקוש משוער</dt><dd className="num">{m.exitRate === null ? "אין עדיין היסטוריה" : `${m.exitRate}% ירדו ב־${Math.min(14, data.historyDays)} ימים`}</dd></div>
          <div><dt>זמן חציוני באוויר</dt><dd className="num">{m.lifeMed === null || data.historyDays < 14 ? "ההיסטוריה עדיין קצרה" : `${m.lifeMed} ימים`}</dd></div>
          <div><dt>חדשות השבוע</dt><dd className="num">{m.newN}</dd></div>
          <div><dt>הורדות מחיר</dt><dd className="num">{m.dropShare}%{m.chgAvg !== null ? ` · ${pctTxt(m.chgAvg)} ב־14 יום` : ""}</dd></div>
        </dl>
      </div>

      <div className="mkt__grid">
        <section className="mkt__box">
          <h3>מחיר מבוקש לפי שנתון</h3>
          {m.years?.length ? (
            <ul className="mkt__years">
              {m.years.map((y) => (
                <li key={y.y}>
                  <span className="num">{y.y}</span>
                  <span className="mkt__range" aria-hidden><i style={{ insetInlineStart: `${(y.low / topYear) * 100}%`, width: `${Math.max(2, ((y.high - y.low) / topYear) * 100)}%` }} /><b style={{ insetInlineStart: `${(y.med / topYear) * 100}%` }} /></span>
                  <span className="num">{ils(y.med)} <small className="muted">({y.n})</small></span>
                </li>
              ))}
            </ul>
          ) : <p className="muted">מעט מדי מודעות לפירוק לפי שנתון.</p>}
          <p className="muted mkt__small">חציון, ובפס: רבע תחתון עד רבע עליון. בסוגריים מספר המודעות.</p>
        </section>
        <section className="mkt__box">
          <h3>לפי קילומטראז׳</h3>
          {m.km?.length ? (
            <table className="mkt__table mkt__table--small"><thead><tr><th>ק״מ</th><th>מודעות</th><th>מחיר חציוני</th></tr></thead>
              <tbody>{m.km.map((b) => <tr key={b.band}><td>{b.band}</td><td className="num">{b.n}</td><td className="num">{ils(b.med)}</td></tr>)}</tbody></table>
          ) : <p className="muted">מעט מדי מודעות.</p>}
          <p className="muted mkt__small">ק״מ חציוני בהיצע: {kmFmt(m.kmMed)}. השנתון והקילומטראז׳ משפיעים יחד, אז כדאי להעריך רכב מסוים במחשבון.</p>
        </section>
      </div>

      <section className="mkt__box">
        <h3>היסטוריית מחיר והיצע</h3>
        <Trend points={illustrativeTrend(m.key, m.med, m.n)} />
        <p className="mkt__illus">⚠ להמחשה בלבד: נקודת היום אמיתית, הקו שלפניה מדומה עד שתצטבר היסטוריה אמיתית. {m.historyN ? `עד עכשיו נמדדו ${m.historyN} מודעות של הדגם ב־14 הימים האחרונים.` : ""}</p>
      </section>

      <div className="mkt__grid">
        <section className="mkt__box">
          <h3>הזדמנויות רכישה ({opps.length})</h3>
          {opps.length ? (
            <ul className="mkt__opps">
              {opps.slice(0, 6).map((o) => (
                <li key={o.id}>
                  <Link href={`/dealer/calculator?id=${encodeURIComponent(o.id)}`}>
                    <b>{o.year} · {kmFmt(o.km)}</b> <span className="num">{ils(o.price)}</span>
                    <span className="muted"> · {Math.round(o.pct)}% מתחת · רווח {ils(o.net)}{isNew(o.listedAt, now) ? " · חדשה" : ""}{o.drop ? " · הוריד מחיר" : ""}{o.sample ? " · דוגמה" : ""}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : <p className="muted">אין כרגע מודעות של הדגם מתחת לשווי השוק.</p>}
          {opps.length > 0 && <Link href={`/dealer?models=${encodeURIComponent(m.key)}&makes=${encodeURIComponent(m.make)}${mineQ}`} className="textlink">לכל ההזדמנויות בציד עסקאות ←</Link>}
        </section>
        <section className="mkt__box">
          <h3>תחזוקה וסיכונים לבדוק</h3>
          <p className="muted mkt__small">לפי גיל וקילומטראז׳ טיפוסיים בהיצע ({typical.year}, {kmFmt(typical.km)}), לא ממצא על רכב מסוים ולא נתוני אמינות של הדגם.</p>
          <ul className="mkt__risks">
            {risks.map((r) => <li key={r.label}><b>{r.label}</b> · {r.why}. לבדוק: {r.check}</li>)}
            {maint.map((x) => <li key={x.key}><b>{x.label}</b> · {x.when} · {ils(x.low)}–{ils(x.high)} <span className="muted">(הערכה להמחשה)</span></li>)}
          </ul>
        </section>
      </div>
    </>
  );
}

function Trend({ points }: { points: TrendPoint[] }) {
  const W = 640, H = 170, pad = 28;
  const vals = points.map((p) => p.median), min = Math.min(...vals) * 0.98, max = Math.max(...vals) * 1.02;
  const x = (i: number) => W - pad - (i / (points.length - 1)) * (W - pad * 2);
  const y = (v: number) => 12 + (1 - (v - min) / (max - min || 1)) * (H - 40);
  const d = points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.median).toFixed(1)}`).join(" ");
  const last = points[points.length - 1], first = points[0];
  return (
    <svg className="mkt__trend" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`מגמה להמחשה: מ־${ils(first.median)} ל־${ils(last.median)}`}>
      <path d={d} fill="none" stroke="var(--chart-market, #9aa3ad)" strokeWidth="2" strokeDasharray="5 4" />
      <circle cx={x(points.length - 1)} cy={y(last.median)} r="5" fill="var(--orange, #f60)" />
      <text x={x(points.length - 1) + 10} y={y(last.median) + 22} fontSize="12" textAnchor="start" fontWeight="700">היום {ils(last.median)}</text>
      <text x={x(0)} y={H - 6} fontSize="11" textAnchor="end" fill="currentColor" opacity=".6">{fmtDate(first.week)}</text>
      <text x={x(points.length - 1)} y={H - 6} fontSize="11" textAnchor="start" fill="currentColor" opacity=".6">{fmtDate(last.week)}</text>
    </svg>
  );
}

function Coverage({ data, demo }: { data: MarketData; demo: boolean }) {
  return (
    <footer className="mkt__cov">
      <b>מקור וכיסוי:</b> {data.total.toLocaleString("he-IL")} מודעות פעילות ({data.sources.map((s) => `${hostHe(s.host)} ${s.n.toLocaleString("he-IL")}`).join(", ")}).
      {" "}עודכן {new Date(data.asOf).toLocaleString("he-IL", { dateStyle: "short", timeStyle: "short" })}. היסטוריית שוק נאספת {data.since ? `מ־${fmtDate(data.since)} (${data.historyDays} ימים)` : "מתחילת האיסוף"}, ולכן מדדי הביקוש והמגמה עדיין ראשוניים.
      {" "}מחיר מבוקש אינו מחיר מכירה, ומודעה שירדה מהאוויר לא נספרת כמכירה. ״חדשות״ הן מודעות שנכנסו למאגר אחרי האיסוף הראשון של כל מקור.
      {demo && " בחשבון ההדגמה ההזדמנויות כוללות גם מודעות דוגמה, מסומנות ״דוגמה״."}
    </footer>
  );
}
