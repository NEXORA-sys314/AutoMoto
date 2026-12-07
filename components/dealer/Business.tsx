"use client";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabaseBrowser";
import { logAction } from "@/lib/actions";
import { seedDemo } from "@/lib/demoSeed";
import { businessStats, emptySettings, monthlyFixed, overheadPerCar, PREP_LEVEL_HE, SYSTEM_DEFAULTS, type BusinessSettings, type FixedCost } from "@/lib/business";
import type { Region } from "@/lib/types";
import type { DealerCar } from "@/lib/dealerTypes";
import { REGION_HE, ils, makeHe } from "@/lib/i18n";
import type { Dealer } from "./useDealer";
import { DEFAULT_LEAD_SETTINGS, type LeadSettings } from "@/lib/leads";

const num = (v: string) => { const x = parseInt(v.replace(/[^\d]/g, ""), 10); return Number.isFinite(x) ? x : 0; };
const orNull = (v: string) => { const x = num(v); return x > 0 ? x : null; };

/**
 * "העסק שלי": business performance from the car files, and the settings every deal and search starts from
 * (fixed monthly costs, expected sales, profit and time targets). Saved per business in automoto_business.
 */
export default function Business({ dealer }: { dealer: Dealer }) {
  const sb = supabase();
  const [cars, setCars] = useState<DealerCar[] | null>(null);
  const [s, setS] = useState<BusinessSettings>(emptySettings);
  const [state, setState] = useState<"" | "saving" | "saved" | "err">("");
  const [dirty, setDirty] = useState(false);

  const load = useCallback(async () => {
    if (!sb) return;
    if (dealer.is_demo) await seedDemo(sb);
    const [c, b] = await Promise.all([
      sb.from("automoto_dealer_cars").select("*").neq("status", "tracking"),
      sb.from("automoto_business").select("*").maybeSingle(),
    ]);
    setCars((c.data ?? []) as DealerCar[]);
    if (b.data) setS({ ...emptySettings(), ...(b.data as Partial<BusinessSettings>) } as BusinessSettings);
  }, [sb, dealer.is_demo]);
  useEffect(() => { load(); }, [load]);

  const stats = useMemo(() => (cars ? businessStats(cars) : null), [cars]);
  const fixed = monthlyFixed(s);
  const perCar = overheadPerCar(s);
  const edit = (p: Partial<BusinessSettings>) => { setS((x) => ({ ...x, ...p })); setDirty(true); setState(""); };
  const editCost = (i: number, p: Partial<FixedCost>) => edit({ fixed_costs: s.fixed_costs.map((c, j) => (j === i ? { ...c, ...p } : c)) });

  async function save() {
    if (!sb) return;
    setState("saving");
    const { data: u } = await sb.auth.getUser();
    const row = { user_id: u.user?.id, fixed_costs: s.fixed_costs.filter((c) => c.label.trim()), monthly_sales: s.monthly_sales, target_profit: s.target_profit, target_days: s.target_days, prep_level: s.prep_level, finance_rate: s.finance_rate, daily_cost: s.daily_cost, buy_box: s.buy_box, updated_at: new Date().toISOString() };
    const { error } = await sb.from("automoto_business").upsert(row);
    if (error) return setState("err");
    await logAction(sb, "business.settings", { type: "business", id: row.user_id ?? "" }, { fixed: monthlyFixed(s), monthly_sales: s.monthly_sales });
    setState("saved"); setDirty(false);
  }

  if (!cars || !stats) return <div className="skeleton" style={{ height: 240 }} />;
  const gap = stats.actualVsPlanned - stats.planned;

  return (
    <div className="biz">
      <div className="hunt__bar"><div>
        <h1>העסק שלי</h1>
        <p className="muted">איך העסק של {dealer.business_name} עובד, וההגדרות שכל עסקה וכל חיפוש מתחילים מהן.</p>
      </div></div>
      {dealer.is_demo && <p className="demo-note">חשבון הדמיה: כל הרכבים והמספרים כאן הם דוגמאות להמחשה.</p>}

      <section className="biz__block">
        <h2>ביצועים</h2>
        <div className="inv-stats biz__stats">
          <div><span>רכבים שנמכרו</span><b className="num">{stats.sold}</b><small>{stats.soldMonth} החודש</small></div>
          <div className="is-green"><span>רווח לפני מס</span><b className="num">{ils(stats.profit)}</b><small>{ils(stats.profitMonth)} החודש</small></div>
          <div><span>רווח ממוצע לרכב</span><b className="num">{stats.avgProfit !== null ? ils(stats.avgProfit) : "—"}</b><small>לפני תקורה</small></div>
          <div><span>זמן ממוצע במלאי</span><b className="num">{stats.avgDays !== null ? `${stats.avgDays} ימים` : "—"}</b><small>מקנייה עד מכירה</small></div>
          <div><span>הון מושקע במלאי</span><b className="num">{ils(stats.capital)}</b><small>{stats.stock} רכבים</small></div>
          <div><span>תחזית מול בפועל</span><b className={`num ${gap < 0 ? "neg" : ""}`}>{stats.compared ? `${gap >= 0 ? "+" : "−"}${ils(Math.abs(gap))}` : "—"}</b><small>{stats.compared ? `על ${stats.compared} עסקאות שנסגרו` : "אין עדיין עסקאות לסגירה"}</small></div>
        </div>
        <p className="muted small">רווח לפני מס = מחיר מכירה פחות מחיר קנייה ועלויות הכנה. ההוצאות הקבועות של העסק לא נכללות בו, והן מוצגות בנפרד למטה.</p>
      </section>

      <section className="biz__block">
        <h2>הוצאות קבועות בחודש</h2>
        <p className="muted">מגדירים פעם אחת ומשנים מתי שרוצים. מחשבון העסקה והעוזר משתמשים בהן כדי להציג רווח אחרי תקורה.</p>
        <div className="biz__costs">
          {s.fixed_costs.map((c, i) => (
            <div key={c.key} className="biz__cost">
              <input className="input" value={c.label} onChange={(e) => editCost(i, { label: e.target.value })} aria-label="שם ההוצאה" maxLength={40} />
              <label className="biz__money"><input className="input num" inputMode="numeric" value={c.monthly ? c.monthly.toLocaleString("he-IL") : ""} placeholder="0" onChange={(e) => editCost(i, { monthly: num(e.target.value) })} aria-label={`${c.label} בחודש`} /><span>₪ לחודש</span></label>
              <button type="button" className="icon-btn" onClick={() => edit({ fixed_costs: s.fixed_costs.filter((_, j) => j !== i) })} aria-label={`הסרת ${c.label}`}>✕</button>
            </div>
          ))}
          <button type="button" className="btn btn--ghost btn--sm" onClick={() => edit({ fixed_costs: [...s.fixed_costs, { key: `c${Date.now().toString(36)}`, label: "הוצאה נוספת", monthly: 0 }] })}>+ הוצאה</button>
        </div>
        <div className="biz__grid">
          <label className="field"><span>כמה רכבים אתם מוכרים בחודש (צפי)</span>
            <input className="input num" inputMode="numeric" value={s.monthly_sales ?? ""} placeholder="למשל 6" onChange={(e) => edit({ monthly_sales: orNull(e.target.value) })} /></label>
          <div className="biz__overhead">
            <span>סך הוצאות קבועות: <b className="num">{ils(fixed)}</b> בחודש</span>
            <span>תקורה לכל רכב: <b className="num">{perCar !== null ? ils(perCar) : "—"}</b></span>
            <small className="muted">{perCar !== null ? `הוצאות חודשיות חלקי ${s.monthly_sales} מכירות בחודש. זו הצעה לחלוקת ההוצאות, לא נתון חשבונאי.` : "מלאו כמה רכבים אתם מוכרים בחודש כדי לחלק את ההוצאות."}</small>
          </div>
        </div>
      </section>

      <section className="biz__block">
        <h2>יעדים והעדפות</h2>
        <div className="biz__grid">
          <label className="field"><span>רווח רצוי לרכב (₪)</span>
            <input className="input num" inputMode="numeric" value={s.target_profit ? s.target_profit.toLocaleString("he-IL") : ""} placeholder="למשל 5,000" onChange={(e) => edit({ target_profit: orNull(e.target.value) })} /></label>
          <label className="field"><span>זמן מכירה רצוי (ימים)</span>
            <input className="input num" inputMode="numeric" value={s.target_days ?? ""} placeholder="למשל 30" onChange={(e) => edit({ target_days: orNull(e.target.value) })} /></label>
          <label className="field"><span>יכולת השבחה</span>
            <select className="input" value={s.prep_level ?? ""} onChange={(e) => edit({ prep_level: (e.target.value || null) as BusinessSettings["prep_level"] })}>
              <option value="">לא הוגדר</option>
              {Object.entries(PREP_LEVEL_HE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select></label>
        </div>
        <h3 className="biz__sub">עלויות זמן</h3>
        <p className="muted small">כל יום שרכב עומד עולה כסף. המחשבון מוסיף את העלויות האלה לפי מספר הימים עד המכירה.</p>
        <div className="biz__grid">
          <label className="field"><span>ריבית מימון שנתית (%)</span>
            <input className="input num" inputMode="decimal" value={s.finance_rate !== null ? String(+(s.finance_rate * 100).toFixed(2)) : ""} placeholder={`ברירת מחדל ${SYSTEM_DEFAULTS.finance_rate * 100}`} onChange={(e) => { const x = parseFloat(e.target.value.replace(/[^\d.]/g, "")); edit({ finance_rate: Number.isFinite(x) ? Math.min(x, 100) / 100 : null }); }} />
            <small className="muted">על הכסף ששקוע ברכב (הלוואה או הון עצמי)</small></label>
          <label className="field"><span>עלות החזקה ליום (₪)</span>
            <input className="input num" inputMode="numeric" value={s.daily_cost ?? ""} placeholder="למשל 30" onChange={(e) => edit({ daily_cost: e.target.value.trim() === "" ? null : num(e.target.value) })} />
            <small className="muted">חניה, ביטוח, ירידת ערך בזמן ההמתנה</small></label>
        </div>
        <p className="muted small">שדה שנשאר ריק משתמש בברירת המחדל של המערכת: רווח {ils(SYSTEM_DEFAULTS.target_profit)}, {SYSTEM_DEFAULTS.target_days} ימים, ריבית {SYSTEM_DEFAULTS.finance_rate * 100}%.</p>
      </section>

      <section className="biz__block">
        <h2>העדפות רכישה</h2>
        <BoxView box={s.buy_box} onClear={() => edit({ buy_box: {} })} />
        <p className="muted small">העדפות הרכישה (תקציב, יצרנים, דגמים, שנתונים, קילומטראז׳ ואזורים) נקבעות ונשמרות מ<Link href="/dealer" className="textlink">ציד העסקאות</Link>, וכל חיפוש חדש מתחיל מהן.</p>
      </section>

      <LeadReplySettings demo={!!dealer.is_demo} />

      <div className="biz__save">
        <button className="btn btn--primary" onClick={save} disabled={!dirty || state === "saving"}>{state === "saving" ? "שומר…" : "שמירת ההגדרות"}</button>
        {state === "saved" && <span className="form-msg">נשמר ✓</span>}
        {state === "err" && <span className="form-msg form-msg--err" role="alert">השמירה נכשלה</span>}
      </div>
    </div>
  );
}

/** How lead replies go out: suggested for the dealer to send, or sent automatically where a connected channel allows it. Saved on change. */
function LeadReplySettings({ demo }: { demo: boolean }) {
  const sb = supabase();
  const [mode, setMode] = useState<LeadSettings["reply_mode"] | null>(null);
  const [msg, setMsg] = useState("");
  useEffect(() => { sb?.from("automoto_business").select("lead_settings").maybeSingle().then(({ data }) => setMode(((data?.lead_settings as LeadSettings) ?? DEFAULT_LEAD_SETTINGS).reply_mode)); }, [sb]);
  async function pick(m: LeadSettings["reply_mode"]) {
    setMode(m); setMsg("");
    const { data: u } = await sb!.auth.getUser();
    if (!u.user) return;
    const { error } = await sb!.from("automoto_business").upsert({ user_id: u.user.id, lead_settings: { reply_mode: m }, updated_at: new Date().toISOString() });
    setMsg(error ? "השמירה נכשלה" : "נשמר ✓");
    if (!error) await logAction(sb!, "business.lead_settings", undefined, { reply_mode: m });
  }
  if (!mode) return null;
  return (
    <section className="biz__block">
      <h2>מענה ללידים</h2>
      <div className="biz__radio" role="radiogroup" aria-label="אופן המענה">
        <label className="check"><input type="radio" name="reply_mode" checked={mode === "suggest"} onChange={() => pick("suggest")} /> <span><b>הצעת תשובות</b> <small className="muted">המערכת מציעה נוסח, אתם בודקים ושולחים.</small></span></label>
        <label className="check"><input type="radio" name="reply_mode" checked={mode === "auto"} onChange={() => pick("auto")} /> <span><b>שליחה אוטומטית בערוצים מחוברים</b> <small className="muted">רק בערוץ שחובר בהרשאה רשמית ומאפשר שליחה. וואטסאפ ושיחות נשארים אצלכם.</small></span></label>
      </div>
      <p className="muted small">{demo ? "בחשבון הדמיה השליחה האוטומטית מדומה ומסומנת, ושום הודעה לא נשלחת ללקוח." : "עדיין אין ערוץ מחובר שמאפשר שליחה אוטומטית, ולכן בפועל תקבלו הצעות תשובה."}</p>
      {msg && <span className="form-msg" role="status">{msg}</span>}
    </section>
  );
}

type Box = { maxPrice?: number; minYear?: number; maxYear?: number; maxKm?: number; makes?: string[]; models?: string[]; regions?: Region[]; privateOnly?: boolean; minGapPct?: number; minSell?: number };
function BoxView({ box, onClear }: { box: Record<string, unknown>; onClear: () => void }) {
  const b = box as Box;
  const rows: [string, string][] = [];
  if (b.maxPrice) rows.push(["תקציב", `עד ${ils(b.maxPrice)}`]);
  if (b.minYear || b.maxYear) rows.push(["שנתון", `${b.minYear ?? "…"}–${b.maxYear ?? "…"}`]);
  if (b.maxKm) rows.push(["קילומטראז׳", `עד ${b.maxKm.toLocaleString("he-IL")} ק״מ`]);
  if (b.makes?.length) rows.push(["יצרנים", b.makes.map(makeHe).join(", ")]);
  if (b.models?.length) rows.push(["דגמים", `${b.models.length} דגמים`]);
  if (b.regions?.length) rows.push(["אזורים", b.regions.map((r) => REGION_HE[r] ?? r).join(", ")]);
  if (b.minGapPct) rows.push(["פער ממחיר השוק", `לפחות ${b.minGapPct}%`]);
  if (b.minSell) rows.push(["סחירות", `לפחות ${b.minSell}`]);
  if (b.privateOnly) rows.push(["מוכרים", "פרטיים בלבד"]);
  if (!rows.length) return <p className="muted">עוד לא נשמרו העדפות. ציד העסקאות מציג כרגע את כל השוק.</p>;
  return (
    <div className="biz__box">
      <dl>{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      <button type="button" className="btn btn--ghost btn--sm" onClick={onClear}>איפוס להצגת כל השוק</button>
    </div>
  );
}
