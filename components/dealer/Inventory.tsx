"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabaseBrowser";
import { CAR_STATUS_HE, STOCK_STATUSES, carProfit, carTitle, prepCost, type CarStatus, type DealerCar, type PrepTask } from "@/lib/dealerTypes";
import { demoCars, seedDemo } from "@/lib/demoSeed";
import { ils, kmFmt, makeHe } from "@/lib/i18n";
import { carAlerts, daysInStock, groupOf, PREP_GROUPS, type CarAlert } from "@/lib/prepPlan";
import CarEditor from "./CarEditor";
import { loadBusiness } from "./businessClient";
import type { Dealer } from "./useDealer";

const COLS: CarStatus[] = STOCK_STATUSES;
const FLAG_HE: Record<string, string> = { overrun: "חריגה בתקציב", prep_delay: "הכנה מתעכבת", ready_idle: "מוכן ולא פורסם", long_stock: "זמן ארוך במלאי", no_leads: "בלי פניות", loss: "צפוי הפסד", profit_low: "רווח נמוך" };


/** Step 4: cars the dealer bought, what each still needs, a plan for tomorrow, and the real profit at the end. */
export default function Inventory({ dealer }: { dealer: Dealer }) {
  const sb = supabase();
  const [cars, setCars] = useState<DealerCar[] | null>(null);
  const [leadCounts, setLeadCounts] = useState<Record<string, number>>({});
  const [view, setView] = useState<"board" | "plan">("board");
  const [open, setOpen] = useState<DealerCar | "new" | null>(null);
  const [err, setErr] = useState("");
  const [biz, setBiz] = useState<{ target_days?: number | null; target_profit?: number | null }>({});
  const [onlyAlerts, setOnlyAlerts] = useState(false);
  // On a phone the board shows one stage at a time (tabs) instead of squeezed columns.
  const [stage, setStage] = useState<CarStatus | null>(null);

  const load = useCallback(async () => {
    if (!sb) return;
    if (dealer.is_demo) await seedDemo(sb);
    const { data, error } = await sb.from("automoto_dealer_cars").select("*").neq("status", "tracking").order("created_at", { ascending: false });
    if (error) { setErr("הטעינה נכשלה"); return; }
    // Lead counts first, so no car shows a "no leads" flag before they arrive.
    const { data: leads } = await sb.from("automoto_leads").select("car_id").not("car_id", "is", null);
    const counts: Record<string, number> = {};
    for (const l of leads ?? []) counts[l.car_id as string] = (counts[l.car_id as string] ?? 0) + 1;
    setLeadCounts(counts);
    setCars((data ?? []) as DealerCar[]);
    loadBusiness(sb).then(({ settings }) => setBiz({ target_days: settings.target_days, target_profit: settings.target_profit })).catch(() => {});
  }, [sb, dealer.is_demo]);
  useEffect(() => { load(); }, [load]);
  // Open a car straight from a link (?car=id), e.g. right after "I bought it" in the calculator.
  useEffect(() => {
    if (!cars) return;
    const id = new URLSearchParams(window.location.search).get("car");
    const c = id && cars.find((x) => x.id === id);
    if (c) { setOpen(c); window.history.replaceState(null, "", "/dealer/inventory"); }
  }, [cars]);

  async function patch(id: string, p: Partial<DealerCar>) {
    setCars((cs) => cs?.map((c) => (c.id === id ? { ...c, ...p } : c)) ?? cs);
    // public_id is written only by the server when publishing; keep it in local state only.
    const { public_id: _skip, ...rest } = p;
    void _skip;
    const { error } = await sb!.from("automoto_dealer_cars").update({ ...rest, updated_at: new Date().toISOString() }).eq("id", id);
    if (error) { setErr("השמירה נכשלה"); load(); }
  }
  async function addSamples() {
    const { error } = await sb!.from("automoto_dealer_cars").insert(demoCars());
    if (error) setErr("ההוספה נכשלה"); else load();
  }

  const stats = useMemo(() => {
    const list = cars ?? [];
    const stock = list.filter((c) => c.status !== "sold");
    const month = new Date().toISOString().slice(0, 7);
    const soldMonth = list.filter((c) => c.status === "sold" && (c.sold_at ?? "").startsWith(month));
    return {
      stock: stock.length,
      capital: stock.reduce((s, c) => s + (c.bought_price ?? 0) + prepCost(c), 0),
      planned: stock.reduce((s, c) => s + (carProfit(c).planned ?? 0), 0),
      earned: soldMonth.reduce((s, c) => s + (carProfit(c).actual ?? 0), 0),
      soldMonth: soldMonth.length,
    };
  }, [cars]);

  const alerts = useMemo(() => {
    const m: Record<string, CarAlert[]> = {};
    for (const c of cars ?? []) { const a = carAlerts(c, { ...biz, leads: leadCounts[c.id] ?? 0 }); if (a.length) m[c.id] = a; }
    return m;
  }, [cars, biz, leadCounts]);
  const alertCount = Object.keys(alerts).length;
  // Phone tabs open on the first stage that has cars.
  useEffect(() => { if (cars && stage === null) setStage(COLS.find((st) => cars.some((c) => c.status === st)) ?? COLS[0]); }, [cars, stage]);

  // Tomorrow's plan: open tasks grouped by kind, so all tests (or all washes) are done in one run.
  const plan = useMemo(() => {
    const groups = new Map<string, { label: string; items: { car: DealerCar; task: PrepTask }[] }>();
    for (const c of cars ?? []) {
      if (c.status === "sold") continue;
      for (const t of c.tasks) {
        if (t.done) continue;
        const k = t.key === "custom" ? `custom:${t.label}` : t.key;
        const g = groups.get(k) ?? { label: t.label, items: [] };
        g.items.push({ car: c, task: t });
        groups.set(k, g);
      }
    }
    const rank = (g: { items: { task: PrepTask }[] }) => PREP_GROUPS.findIndex((x) => x.key === groupOf(g.items[0].task));
    return [...groups.values()].sort((a, b) => rank(a) - rank(b) || b.items.length - a.items.length);
  }, [cars]);
  const toPublish = (cars ?? []).filter((c) => c.status === "ready");

  function planText() {
    const lines = [`תוכנית עבודה למחר — ${dealer.business_name}`, ""];
    for (const g of plan) { lines.push(`${g.label}:`); for (const { car } of g.items) lines.push(`• ${carTitle(car, makeHe)}${car.plate ? ` (${car.plate})` : ""}`); lines.push(""); }
    if (toPublish.length) { lines.push("לפרסם:"); for (const c of toPublish) lines.push(`• ${carTitle(c, makeHe)}`); }
    return lines.join("\n");
  }

  if (!cars) return <div className="skeleton" style={{ height: 240 }} />;

  return (
    <div className="inv">
      <div className="hunt__bar">
        <div>
          <h1>ניהול מלאי והכנה</h1>
          <p className="muted">כל רכב שקניתם: מה הוא עוד צריך, כמה השקעתם וכמה תרוויחו.</p>
        </div>
        <div className="hunt__sort">
          <div className="seg" role="tablist">
            <button role="tab" aria-selected={view === "board"} className={view === "board" ? "on" : ""} onClick={() => setView("board")}>לוח רכבים</button>
            <button role="tab" aria-selected={view === "plan"} className={view === "plan" ? "on" : ""} onClick={() => setView("plan")}>תוכנית למחר{plan.length ? ` (${plan.reduce((s, g) => s + g.items.length, 0)})` : ""}</button>
          </div>
          <button className="btn btn--primary btn--sm" onClick={() => setOpen("new")}>+ הוספת רכב</button>
        </div>
      </div>
      {err && <p className="form-msg form-msg--err" role="alert">{err}</p>}

      <div className="inv-stats">
        <div><span>רכבים במלאי</span><b className="num">{stats.stock}</b></div>
        <div><span>כסף שקוע במלאי</span><b className="num">{ils(stats.capital)}</b></div>
        <div><span>רווח צפוי מהמלאי</span><b className="num">{ils(stats.planned)}</b></div>
        <div className="is-green"><span>רווח בפועל החודש ({stats.soldMonth} נמכרו)</span><b className="num">{ils(stats.earned)}</b></div>
      </div>

      {alertCount > 0 && view === "board" && (
        <div className="inv-alerts" role="status">
          <span>⚠ {alertCount} {alertCount === 1 ? "רכב דורש" : "רכבים דורשים"} תשומת לב: עיכוב בהכנה, חריגה מתקציב או זמן ארוך במלאי.</span>
          <button className="btn btn--ghost btn--sm" aria-pressed={onlyAlerts} onClick={() => setOnlyAlerts(!onlyAlerts)}>{onlyAlerts ? "הצגת כל הרכבים" : "רק אותם"}</button>
        </div>
      )}

      {cars.length === 0 && (
        <div className="inv-empty">
          <h2>עוד אין רכבים במלאי</h2>
          <p className="muted">כשקונים רכב מציד העסקאות, לוחצים במחשבון "קניתי את הרכב" והוא נכנס לכאן עם כל עלויות ההכנה. אפשר גם להוסיף רכב ידנית.</p>
          <div className="inv-empty__ctas">
            <button className="btn btn--primary" onClick={() => setOpen("new")}>הוספת רכב ידנית</button>
            {dealer.is_demo && <button className="btn btn--ghost" onClick={addSamples}>הוספת 4 רכבים לדוגמה</button>}
          </div>
        </div>
      )}

      {cars.length > 0 && view === "board" && (
        <>
        <div className="inv-stages" role="tablist" aria-label="שלבים">
          {COLS.map((st) => (
            <button key={st} role="tab" aria-selected={stage === st} className={`inv-stage inv-stage--${st} ${stage === st ? "on" : ""}`} onClick={() => setStage(st)}>
              {CAR_STATUS_HE[st]} <span>{cars.filter((c) => c.status === st && (!onlyAlerts || alerts[c.id])).length}</span>
            </button>
          ))}
        </div>
        <div className="inv-board">
          {COLS.map((st) => {
            const col = cars.filter((c) => c.status === st && (!onlyAlerts || alerts[c.id]));
            return (
              <section key={st} className={`inv-col inv-col--${st} ${stage === st ? "is-stage" : ""}`}>
                <h2>{CAR_STATUS_HE[st]} <span>{col.length}</span></h2>
                {col.length === 0 && <p className="inv-col__empty">אין רכבים</p>}
                {col.map((c) => {
                  const done = c.tasks.filter((t) => t.done).length;
                  const p = carProfit(c);
                  const days = daysInStock(c);
                  const al = alerts[c.id] ?? [];
                  return (
                    <button key={c.id} className="inv-card" onClick={() => setOpen(c)}>
                      {c.photos[0] && <img src={c.photos[0]} alt="" loading="lazy" decoding="async" width={320} height={180} />}
                      <strong>{carTitle(c, makeHe)}</strong>
                      <span className="muted">{c.plate ? <span dir="ltr">{c.plate}</span> : "בלי מספר רישוי"}{c.km ? ` · ${kmFmt(c.km)}` : ""}{days !== null && st !== "sold" ? ` · ${days} ימים` : ""}</span>
                      {al.length > 0 && (
                        <span className="inv-card__flags">
                          {al.slice(0, 2).map((a) => <em key={a.key} className={`flag flag--${a.level}`}>{FLAG_HE[a.key] ?? a.text}</em>)}
                        </span>
                      )}
                      {c.tasks.length > 0 && st !== "sold" && (
                        <span className="inv-card__progress" aria-label={`${done} מתוך ${c.tasks.length} משימות`}>
                          <i style={{ width: `${(done / c.tasks.length) * 100}%` }} /><em>{done}/{c.tasks.length} משימות</em>
                        </span>
                      )}
                      <span className="inv-card__money">
                        {st === "sold"
                          ? <>רווח בפועל <b className={`num ${p.actual !== null && p.actual < 0 ? "neg" : ""}`}>{p.actual !== null ? ils(p.actual) : "—"}</b>{p.planned !== null && <em> (תוכנן {ils(p.planned)})</em>}</>
                          : <>רווח צפוי <b className="num">{p.planned !== null ? ils(p.planned) : "—"}</b></>}
                      </span>
                      {!!leadCounts[c.id] && <span className="inv-card__leads">📞 {leadCounts[c.id]} פניות</span>}
                    </button>
                  );
                })}
              </section>
            );
          })}
        </div>
        </>
      )}

      {cars.length > 0 && view === "plan" && (
        <div className="plan">
          {plan.length === 0 && toPublish.length === 0 && <p className="muted">אין משימות פתוחות. כל הרכבים מוכנים 👌</p>}
          {plan.map((g) => (
            <section key={g.label} className="plan__group">
              <h3>{g.label} <span>{g.items.length}</span></h3>
              <ul>
                {g.items.map(({ car, task }) => (
                  <li key={task.id}>
                    <label className="check">
                      <input type="checkbox" checked={task.done} onChange={() => patch(car.id, { tasks: car.tasks.map((t) => (t.id === task.id ? { ...t, done: true } : t)) })} />
                      {carTitle(car, makeHe)}{car.plate ? <span className="muted"> · <span dir="ltr">{car.plate}</span></span> : null}
                    </label>
                    <span className="num muted">{task.cost ? ils(task.cost) : ""}</span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
          {toPublish.length > 0 && (
            <section className="plan__group plan__group--publish">
              <h3>מוכנים, לפרסם <span>{toPublish.length}</span></h3>
              <ul>{toPublish.map((c) => <li key={c.id}><button className="textlink" onClick={() => setOpen(c)}>{carTitle(c, makeHe)}</button></li>)}</ul>
            </section>
          )}
          {(plan.length > 0 || toPublish.length > 0) && (
            <div className="plan__share">
              <a className="btn btn--ghost btn--sm" href={`https://wa.me/?text=${encodeURIComponent(planText())}`} target="_blank" rel="noreferrer">שליחת התוכנית בוואטסאפ</a>
              <button className="btn btn--ghost btn--sm" onClick={() => navigator.clipboard?.writeText(planText())}>העתקה</button>
            </div>
          )}
          <p className="muted small">טיפ מהשטח: מתכננים את מחר כבר בערב. מתחילים מהמשימה שתופסת הכי הרבה זמן (טסט, צבע), ובדרך משאירים רכב אחר בשטיפה.</p>
        </div>
      )}

      {open && (
        <CarEditor
          car={open === "new" ? null : open}
          dealer={dealer}
          leads={open === "new" ? 0 : leadCounts[open.id] ?? 0}
          settings={biz}
          onClose={() => setOpen(null)}
          onSaved={() => { setOpen(null); load(); }}
          onPatch={(p) => { if (open !== "new") { patch(open.id, p); setOpen({ ...open, ...p }); } }}
        />
      )}
    </div>
  );
}
