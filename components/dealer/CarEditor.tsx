"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabaseBrowser";
import { COST_PRESETS } from "@/lib/flip";
import { CAR_STATUS_HE, carProfit, carTitle, newTaskId, prepCost, type CarStatus, type DealerCar, type PrepTask } from "@/lib/dealerTypes";
import { PREP_GROUPS, buildPlan, carAlerts, daysInStock, groupOf, nextTask, planBudget, profitAtPurchase } from "@/lib/prepPlan";
import { PUB_STATUS_HE, channelDef, withChannel, type ChannelAccounts, type ChannelKey, type Marketing } from "@/lib/marketing";
import { removeEverywhereOnSale } from "./publishing";
import { nearTermRisks, repairsTotal, type CarAnalysis } from "@/lib/repairs";
import { MAKE_HE, ils, makeHe } from "@/lib/i18n";
import { X } from "../Icons";
import { dealerFetch, type Dealer } from "./useDealer";

const n = (v: string) => { const x = parseInt(v.replace(/[^\d]/g, ""), 10); return Number.isFinite(x) ? x : null; };
const fmt = (v?: number | null) => (v ? v.toLocaleString("he-IL") : "");
const MAKES = Object.keys(MAKE_HE).sort((a, b) => makeHe(a).localeCompare(makeHe(b), "he"));

async function shrink(file: File, max = 1600): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * scale); c.height = Math.round(bmp.height * scale);
  c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("encode"))), "image/jpeg", 0.82));
}

function NewCar({ onSaved }: { onSaved: () => void }) {
  const [f, setF] = useState({ make: "", model: "", year: "", km: "", plate: "", bought: "", target: "" });
  const [err, setErr] = useState("");
  const set = (p: Partial<typeof f>) => setF({ ...f, ...p });
  return (
    <form className="editor__form" onSubmit={async (e) => {
      e.preventDefault();
      const { error } = await supabase()!.from("automoto_dealer_cars").insert({
        make: f.make, model: f.model.trim(), year: n(f.year), km: n(f.km), plate: f.plate.trim() || null,
        bought_price: n(f.bought), target_price: n(f.target), status: "bought", bought_at: new Date().toISOString().slice(0, 10), tasks: [],
      });
      if (error) return setErr("השמירה נכשלה. בדקו את הפרטים.");
      onSaved();
    }}>
      <div className="field-pair">
        <label className="field"><span>יצרן *</span>
          <select required value={f.make} onChange={(e) => set({ make: e.target.value })}><option value="">בחרו</option>{MAKES.map((m) => <option key={m} value={m}>{makeHe(m)}</option>)}</select>
        </label>
        <label className="field"><span>דגם *</span><input required value={f.model} onChange={(e) => set({ model: e.target.value })} /></label>
      </div>
      <div className="field-pair">
        <label className="field"><span>שנה *</span><input required inputMode="numeric" value={f.year} onChange={(e) => set({ year: e.target.value.replace(/\D/g, "").slice(0, 4) })} /></label>
        <label className="field"><span>ק״מ</span><input inputMode="numeric" value={f.km} onChange={(e) => set({ km: fmt(n(e.target.value)) })} /></label>
      </div>
      <label className="field"><span>מספר רישוי</span><input dir="ltr" autoComplete="off" spellCheck={false} value={f.plate} onChange={(e) => set({ plate: e.target.value })} /></label>
      <div className="field-pair">
        <label className="field"><span>מחיר קנייה (₪)</span><input inputMode="numeric" value={f.bought} onChange={(e) => set({ bought: fmt(n(e.target.value)) })} /></label>
        <label className="field"><span>מחיר מכירה מתוכנן (₪)</span><input inputMode="numeric" value={f.target} onChange={(e) => set({ target: fmt(n(e.target.value)) })} /></label>
      </div>
      {err && <p className="form-msg form-msg--err">{err}</p>}
      <button className="btn btn--primary">הוספה למלאי</button>
    </form>
  );
}

const STAGES: CarStatus[] = ["bought", "prep", "ready", "published", "sold"];
const SECTIONS = [["plan", "תוכנית הכנה"], ["money", "כסף ורווח"], ["source", "מקור ורכישה"], ["check", "בדיקה וסיכונים"], ["pub", "פרסום ופניות"], ["details", "פרטים ותמונות"]] as const;

/** The car file: one place for the car from purchase to sale — plan, money, source, inspection, publishing and leads. */
export default function CarEditor({ car, dealer, leads, settings, onClose, onSaved, onPatch }: {
  car: DealerCar | null; dealer: Dealer; leads: number; settings?: { target_days?: number | null; target_profit?: number | null };
  onClose: () => void; onSaved: () => void; onPatch: (p: Partial<DealerCar>) => void;
}) {
  const [newTask, setNewTask] = useState({ key: "", label: "", cost: "", group: "" });
  const [selling, setSelling] = useState(false);
  const [soldPrice, setSoldPrice] = useState("");
  const [uploading, setUploading] = useState(false);
  const [pub, setPub] = useState<{ busy?: boolean; err?: string; preview?: boolean }>({});

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  if (!car) {
    return (
      <div className="editor" role="dialog" aria-modal="true" aria-label="הוספת רכב">
        <div className="editor__backdrop" onClick={onClose} aria-hidden="true" />
        <aside className="editor__panel">
          <header className="editor__head"><h2>הוספת רכב למלאי</h2><button className="icon-btn" onClick={onClose} aria-label="סגירה"><X size={20} /></button></header>
          <NewCar onSaved={onSaved} />
        </aside>
      </div>
    );
  }

  const p = carProfit(car);
  const sold = car.status === "sold";
  const budget = planBudget(car.tasks);
  const plan = buildPlan(car.tasks);
  const next = nextTask(car.tasks);
  const days = daysInStock(car);
  const alerts = carAlerts(car, { targetDays: settings?.target_days, targetProfit: settings?.target_profit, leads });
  const atBuy = profitAtPurchase(car);
  const analysis = (car.analysis ?? null) as CarAnalysis | null;
  const repairs = (analysis?.repairs ?? []).filter((r) => r.include);
  const maint = (analysis?.maintenance ?? []).filter((m) => m.include);
  const risks = nearTermRisks(car);
  const a = (car.assumptions ?? null) as { days?: number; financeRate?: number; dailyCost?: number; overhead?: number; sale?: number; finance?: number; holding?: number; afterOverhead?: number; at?: string } | null;
  const src = car.source ?? null;

  const setTasks = (tasks: PrepTask[], extra: Partial<DealerCar> = {}) => onPatch({ tasks, ...extra });
  const editTask = (id: string, patch: Partial<PrepTask>) => {
    const tasks = car.tasks.map((x) => (x.id === id ? { ...x, ...patch } : x));
    // The first finished task starts the prep stage on its own.
    const extra: Partial<DealerCar> = patch.done && car.status === "bought" ? { status: "prep" } : {};
    setTasks(tasks, extra);
  };
  const allDone = car.tasks.length > 0 && car.tasks.every((t) => t.done);
  const go = (id: string) => document.getElementById(`cf-${id}`)?.scrollIntoView({ behavior: "smooth", block: "start" });

  async function addPhotos(files: FileList | null) {
    if (!files?.length) return;
    setUploading(true);
    const urls = [...car!.photos];
    for (const file of [...files].slice(0, 12 - urls.length)) {
      try {
        const res = await fetch("/api/sell/photo", { method: "POST", headers: { "content-type": "image/jpeg" }, body: await shrink(file) });
        const d = await res.json();
        if (res.ok) urls.push(d.url);
      } catch { /* skip this photo */ }
    }
    setUploading(false);
    onPatch({ photos: urls });
  }

  async function publish(action: "publish" | "unpublish") {
    setPub({ busy: true });
    const res = await dealerFetch("/api/dealer/publish", { carId: car!.id, action });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) return setPub({ err: d.error ?? "הפרסום נכשל" });
    setPub({ preview: !!d.preview });
    const now = new Date().toISOString();
    const marketing = withChannel(car!.marketing as Marketing, "automoto",
      action === "publish" ? { status: "active", price: car!.target_price ?? null, publishedAt: now, simulated: !!d.preview, text: car!.description ?? undefined } : { status: "removed", removedAt: now },
      { action: action === "publish" ? "publish" : "remove", ok: true, msg: action === "publish" ? (d.preview ? "הדמיה: הרכב סומן כמפורסם, לא עלה לאתר" : "פורסם באתר") : "הוסר מהאתר", simulated: !!d.preview }) as Record<string, unknown>;
    onPatch(action === "publish" ? { status: "published", public_id: d.listingId ?? car!.public_id, marketing } : { status: "ready", public_id: null, marketing });
  }

  const missing = [
    !car.plate && "מספר רישוי",
    car.photos.length < 3 && `לפחות 3 תמונות (יש ${car.photos.length})`,
    !car.target_price && "מחיר מכירה",
    !car.km && "קילומטראז׳",
    !car.city && "עיר",
  ].filter(Boolean) as string[];

  return (
    <div className="editor" role="dialog" aria-modal="true" aria-label={carTitle(car, makeHe)}>
      <div className="editor__backdrop" onClick={onClose} aria-hidden="true" />
      <aside className="editor__panel cf">
        <header className="editor__head">
          <div>
            <span className={`status-pill status-pill--${car.status}`}>{CAR_STATUS_HE[car.status]}</span>
            <h2>{carTitle(car, makeHe)}</h2>
            <p className="muted small cf__meta">
              {car.plate ? <span dir="ltr">{car.plate}</span> : "בלי מספר רישוי"}
              {days !== null && <> · {sold ? `נמכר אחרי ${days} ימים` : `${days} ימים במלאי`}</>}
              {leads > 0 && <> · <Link href="/dealer/leads" className="textlink">📞 {leads} פניות</Link></>}
            </p>
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="סגירה"><X size={20} /></button>
        </header>

        <ol className="cf__stages" aria-label="שלב הרכב">
          {STAGES.map((s, i) => {
            const cur = STAGES.indexOf(car.status);
            return <li key={s} className={i < cur ? "past" : i === cur ? "now" : ""} aria-current={i === cur ? "step" : undefined}>{CAR_STATUS_HE[s]}</li>;
          })}
        </ol>

        {/* Next step */}
        <div className="editor__actions">
          {car.status === "bought" && <button className="btn btn--primary btn--sm" onClick={() => onPatch({ status: "prep" })}>התחלת הכנה</button>}
          {car.status === "prep" && <button className={`btn btn--sm ${allDone ? "btn--primary" : "btn--ghost"}`} onClick={() => onPatch({ status: "ready" })}>✓ הרכב מוכן</button>}
          {car.status === "ready" && <button className="btn btn--ghost btn--sm" onClick={() => onPatch({ status: "prep" })}>חזרה להכנה</button>}
          {car.status === "published" && car.public_id && !dealer.is_demo && <Link href={`/car/${car.public_id}`} target="_blank" className="btn btn--ghost btn--sm">צפייה במודעה</Link>}
          {car.status === "published" && <button className="btn btn--ghost btn--sm" onClick={() => publish("unpublish")} disabled={pub.busy}>הורדת המודעה</button>}
          {!sold && <button className="btn btn--dealer-sold btn--sm" onClick={() => setSelling(true)}>🎉 נמכר!</button>}
          {sold && <button className="btn btn--ghost btn--sm" onClick={() => onPatch({ status: "ready", sold_price: null, sold_at: null })}>ביטול מכירה</button>}
        </div>

        {selling && (
          <form className="editor__sell" onSubmit={async (e) => {
            e.preventDefault();
            const price = n(soldPrice);
            if (!price) return;
            if (car.public_id) await publish("unpublish");
            // The sale takes the car down from every channel it was advertised on.
            const { data: biz } = await supabase()!.from("automoto_business").select("channels").maybeSingle();
            const off = removeEverywhereOnSale(car, dealer, (biz?.channels as ChannelAccounts) ?? {});
            onPatch({ status: "sold", sold_price: price, sold_at: new Date().toISOString().slice(0, 10), marketing: off.marketing as Record<string, unknown> });
            if (off.manual.length) alert(`הרכב נמכר. צריך להוריד ידנית את המודעה ב: ${off.manual.map((k) => channelDef(k).label).join(", ")}`);
            setSelling(false);
          }}>
            <label className="field"><span>בכמה נמכר? (₪)</span><input autoFocus inputMode="numeric" value={soldPrice} onChange={(e) => setSoldPrice(fmt(n(e.target.value)))} /></label>
            <button className="btn btn--primary">שמירה</button>
            {car.public_id && <p className="muted small">המודעה תרד מהאתר אוטומטית.</p>}
          </form>
        )}

        {alerts.length > 0 && (
          <ul className="cf__alerts" aria-label="דורש תשומת לב">
            {alerts.map((al) => (
              <li key={al.key} className={`cf__alert cf__alert--${al.level}`}>
                <span>{al.text}</span>
                {al.suggestion && (
                  <span className="cf__sugg">
                    הצעה לשקילה: להוריד ל־<b className="num">{ils(al.suggestion.price)}</b> (−{al.suggestion.pct}%), רווח צפוי אחרי ההורדה {ils(al.suggestion.profitAfter)}.
                    <button className="btn btn--ghost btn--sm" onClick={() => onPatch({ target_price: al.suggestion!.price, overrides: { ...(car.overrides ?? {}), price_cut_at: new Date().toISOString().slice(0, 10) } })}>עדכון המחיר</button>
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
        {car.status === "prep" && allDone && <p className="cf__ok">✓ כל משימות ההכנה בוצעו. אפשר להעביר ל״מוכן לפרסום״.</p>}

        <nav className="cf__nav" aria-label="חלקי תיק הרכב">
          {SECTIONS.map(([id, label]) => <button key={id} type="button" onClick={() => go(id)}>{label}</button>)}
        </nav>

        {/* Prep plan */}
        <section className="editor__sec" id="cf-plan">
          <div className="cf__sechead">
            <h3>תוכנית הכנה</h3>
            <Link href={`/dealer/inspect?car=${car.id}`} className="textlink small">בדיקת רכב ותיקונים</Link>
          </div>
          {car.tasks.length > 0 && (
            <dl className="cf__budget">
              <div><dt>תקציב (הערכה)</dt><dd className="num">{ils(budget.estimate)}{budget.low !== budget.high && <small> טווח {ils(budget.low)}–{ils(budget.high)}</small>}</dd></div>
              <div><dt>שולם בפועל</dt><dd className="num">{budget.spent ? ils(budget.spent) : "—"}</dd></div>
              <div><dt>צפי כולל</dt><dd className="num">{ils(budget.forecast)}</dd></div>
              <div className={budget.overrun > 0 ? "is-bad" : budget.overrun < 0 ? "is-good" : ""}><dt>{budget.overrun > 0 ? "חריגה" : "מול ההערכה"}</dt><dd className="num">{budget.spent ? `${budget.overrun > 0 ? "+" : budget.overrun < 0 ? "−" : ""}${ils(Math.abs(budget.overrun))}` : "—"}</dd></div>
            </dl>
          )}
          {car.tasks.length > 0 && <p className="muted small">בוצעו {budget.done} מתוך {budget.total}{next && !sold ? <> · הבא בתור: <b>{next.label}</b></> : null}</p>}
          {car.tasks.length === 0 && <p className="muted small">אין עדיין תוכנית. אפשר לבנות אותה מבדיקת הרכב (תמונות ותיקונים), או להוסיף משימות כאן.</p>}
          {plan.map((g) => (
            <div key={g.key} className="pgroup">
              <h4>{g.label} <span className="muted">{g.budget.done}/{g.budget.total} · {ils(g.budget.forecast)}</span></h4>
              <ul className="ptasks">
                {g.tasks.map((t) => {
                  const over = (t.actual ?? null) !== null && (t.actual as number) > (t.cost || 0);
                  return (
                    <li key={t.id} className={`${t.done ? "done" : ""} ${next?.id === t.id && !sold ? "next" : ""}`}>
                      <label className="check"><input type="checkbox" checked={t.done} onChange={(e) => editTask(t.id, { done: e.target.checked, doneAt: e.target.checked ? new Date().toISOString().slice(0, 10) : null })} /> <span>{t.label}</span></label>
                      <label className="ptasks__amt"><small>הערכה{t.low !== undefined && t.high !== undefined ? ` ${fmt(t.low)}–${fmt(t.high)}` : ""}</small>
                        <input aria-label={`הערכת עלות ${t.label}`} inputMode="numeric" defaultValue={fmt(t.cost)} onBlur={(e) => editTask(t.id, { cost: n(e.target.value) ?? 0 })} />
                      </label>
                      <label className={`ptasks__amt ${over ? "over" : ""}`}><small>בפועל</small>
                        <input aria-label={`עלות בפועל ${t.label}`} inputMode="numeric" placeholder="—" defaultValue={fmt(t.actual)} onBlur={(e) => editTask(t.id, { actual: n(e.target.value) })} />
                      </label>
                      <button className="icon-btn" aria-label={`מחיקת ${t.label}`} onClick={() => setTasks(car.tasks.filter((x) => x.id !== t.id))}><X size={16} /></button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
          <form className="tasks__add" onSubmit={(e) => {
            e.preventDefault();
            const preset = COST_PRESETS.find((c) => c.key === newTask.key);
            const label = preset?.label ?? newTask.label.trim();
            if (!label) return;
            const t: PrepTask = { id: newTaskId(), key: preset?.key ?? "custom", label, cost: n(newTask.cost) ?? preset?.amount ?? 0, done: false };
            setTasks([...car.tasks, { ...t, group: newTask.group || groupOf(t) }]);
            setNewTask({ key: "", label: "", cost: "", group: "" });
          }}>
            <select aria-label="סוג משימה" value={newTask.key} onChange={(e) => { const pr = COST_PRESETS.find((c) => c.key === e.target.value); setNewTask({ ...newTask, key: e.target.value, label: "", cost: pr ? fmt(pr.amount) : "" }); }}>
              <option value="">משימה אחרת…</option>
              {COST_PRESETS.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
            </select>
            {!newTask.key && <input aria-label="שם המשימה" placeholder="למשל: מגני רפש" value={newTask.label} onChange={(e) => setNewTask({ ...newTask, label: e.target.value })} />}
            {!newTask.key && (
              <select aria-label="קבוצה" value={newTask.group} onChange={(e) => setNewTask({ ...newTask, group: e.target.value })}>
                <option value="">קבוצה אוטומטית</option>
                {PREP_GROUPS.map((g) => <option key={g.key} value={g.key}>{g.label}</option>)}
              </select>
            )}
            <input aria-label="עלות משוערת" placeholder="₪" inputMode="numeric" value={newTask.cost} onChange={(e) => setNewTask({ ...newTask, cost: fmt(n(e.target.value)) })} />
            <button className="btn btn--ghost btn--sm">הוספה</button>
          </form>
          <p className="muted small">הסדר המומלץ: מכונאות ובטיחות, פחחות וצבע, ניקיון, ואז פרסום. ההערכות הן טווחי מחיר כלליים ולא אבחון: המחיר הסופי נקבע במוסך. כשמזינים עלות בפועל, הרווח הצפוי מתעדכן לפיה.</p>
        </section>

        {/* Money */}
        <section className="editor__sec" id="cf-money">
          <h3>כסף ורווח</h3>
          <div className="field-pair">
            <label className="field"><span>מחיר קנייה (₪)</span><input inputMode="numeric" defaultValue={fmt(car.bought_price)} onBlur={(e) => onPatch({ bought_price: n(e.target.value) })} /></label>
            <label className="field"><span>{sold ? "נמכר ב־ (₪)" : "מחיר מכירה מתוכנן (₪)"}</span>
              {sold ? <input inputMode="numeric" defaultValue={fmt(car.sold_price)} onBlur={(e) => onPatch({ sold_price: n(e.target.value) })} />
                : <input key={car.target_price ?? 0} inputMode="numeric" defaultValue={fmt(car.target_price)} onBlur={(e) => onPatch({ target_price: n(e.target.value) })} />}
            </label>
          </div>
          <dl className="cf__money">
            <div><dt>קנייה</dt><dd className="num">{car.bought_price ? ils(car.bought_price) : "—"}</dd></div>
            <div><dt>הכנה {budget.spent ? "(בפועל + שנותר)" : "(הערכה)"}</dt><dd className="num">{ils(prepCost(car))}</dd></div>
            <div><dt>{sold ? "רווח בפועל" : "רווח צפוי עכשיו"}</dt><dd className={`num ${(sold ? p.actual : p.planned) !== null && (sold ? p.actual! : p.planned!) < 0 ? "neg" : "pos"}`}>{(sold ? p.actual : p.planned) !== null ? ils((sold ? p.actual : p.planned)!) : "—"}</dd></div>
            {atBuy !== null && <div><dt>תוכנן בזמן הקנייה</dt><dd className="num">{ils(atBuy)}</dd></div>}
          </dl>
          {!sold && atBuy !== null && p.planned !== null && Math.abs(p.planned - atBuy) >= 500 && (
            <p className="muted small">{p.planned < atBuy ? `הרווח הצפוי ירד ב־${ils(atBuy - p.planned)} מאז הקנייה (הכנה יקרה מהצפוי או מחיר מכירה נמוך יותר).` : `הרווח הצפוי עלה ב־${ils(p.planned - atBuy)} מאז הקנייה.`}</p>
          )}
          {sold && p.actual !== null && p.planned !== null && (
            <p className="muted small">{p.actual >= p.planned ? "✓ עמדתם ביעד. ככה מתמחרים." : `הרווח יצא ${ils(p.planned - p.actual)} פחות מהתכנון. כדאי לבדוק אם ההכנה עלתה יותר, או שהמחיר ירד במשא ומתן.`}</p>
          )}
          <p className="muted small">רווח = מכירה פחות קנייה והכנה, לפני הוצאות קבועות ומס.</p>
        </section>

        {/* Source and purchase */}
        <section className="editor__sec" id="cf-source">
          <h3>מקור ורכישה</h3>
          {src ? (
            <div className="cf__src">
              {src.imageUrl && <img src={src.imageUrl} alt="" width={96} height={72} loading="lazy" decoding="async" />}
              <div>
                <b>{src.title ?? carTitle(car, makeHe)}</b>
                <p className="muted small">
                  מחיר מבוקש {src.price ? ils(src.price) : "—"}{src.estimate ? ` · שווי מוערך ${ils(src.estimate)}` : ""}
                  {src.previousPrice ? ` · לפני כן ${ils(src.previousPrice)}` : ""}{src.trackedAt ? ` · נשמר ${new Date(src.trackedAt).toLocaleDateString("he-IL")}` : ""}
                </p>
                {src.sample ? <p className="demo-note">מודעת דוגמה (חשבון הדמיה), בלי עמוד ציבורי.</p>
                  : src.url ? <a className="textlink small" href={src.url} target={src.url.startsWith("/") ? undefined : "_blank"} rel="noreferrer">המודעה המקורית</a> : null}
              </div>
            </div>
          ) : car.listing_id ? <Link href={`/car/${car.listing_id}`} className="textlink small">המודעה המקורית שממנה קניתם</Link>
            : <p className="muted small">הרכב נוסף ידנית, בלי מודעת מקור.</p>}
          <dl className="cf__kv">
            <div><dt>תאריך קנייה</dt><dd>{car.bought_at ? new Date(car.bought_at).toLocaleDateString("he-IL") : "—"}</dd></div>
            <div><dt>מחיר קנייה</dt><dd className="num">{car.bought_price ? ils(car.bought_price) : "—"}</dd></div>
            {a?.sale !== undefined && <div><dt>מחיר מכירה שתוכנן</dt><dd className="num">{ils(a.sale)}</dd></div>}
            {a?.days !== undefined && <div><dt>ימים עד מכירה (הנחה)</dt><dd className="num">{a.days}</dd></div>}
            {a?.finance !== undefined && a.finance > 0 && <div><dt>עלות מימון צפויה</dt><dd className="num">{ils(a.finance)}</dd></div>}
            {a?.holding !== undefined && a.holding > 0 && <div><dt>עלות החזקה צפויה</dt><dd className="num">{ils(a.holding)}</dd></div>}
          </dl>
          {a && <p className="muted small">ההנחות נשמרו ברגע הקנייה מהמחשבון, כדי להשוות בסוף מה תוכנן מול מה שקרה.</p>}
        </section>

        {/* Inspection, risks, maintenance */}
        <section className="editor__sec" id="cf-check">
          <div className="cf__sechead">
            <h3>בדיקה וסיכונים</h3>
            <Link href={`/dealer/inspect?car=${car.id}`} className="textlink small">{analysis?.inspection || repairs.length ? "לבדיקה המלאה" : "התחלת בדיקה"}</Link>
          </div>
          {analysis?.inspection?.ai?.summary && <p className="small">{analysis.inspection.ai.summary}</p>}
          {repairs.length > 0 ? (
            <p className="small">בבדיקה נמצאו <b>{repairs.length}</b> תיקונים שנכנסו לתוכנית, בהערכה של <b className="num">{ils(repairsTotal(repairs))}</b>.{repairs.some((r) => r.needsPro) ? " חלקם דורשים בדיקת מוסך לפני שמחליטים." : ""}</p>
          ) : <p className="muted small">עוד לא נשמרה בדיקה לרכב הזה. בבדיקה מצלמים, מסמנים ליקויים ומקבלים טווח עלות לכל תיקון.</p>}
          {maint.length > 0 && <p className="small">תחזוקה צפויה שנכנסה לתוכנית: {maint.map((m) => m.label).join(" · ")}</p>}
          {risks.length > 0 && (
            <>
              <h4 className="cf__h4">סיכונים כלליים לגיל ולקילומטראז׳</h4>
              <ul className="cf__risks">{risks.map((r) => <li key={r.label}><b>{r.label}</b> <span className="muted">— {r.why}. מומלץ: {r.check}.</span></li>)}</ul>
              <p className="muted small">אלה סיכונים כלליים, לא ממצא על הרכב הזה. אין לנו היסטוריית טיפולים שלו אלא אם הוזנה.</p>
            </>
          )}
        </section>

        {/* Publishing and leads */}
        <section className="editor__sec" id="cf-pub">
          <h3>פרסום ופניות</h3>
          <p className="small">
            {car.status === "published" ? "המודעה פעילה" : sold ? "הרכב נמכר" : "עוד לא פורסם"}
            {car.target_price ? ` · מחיר מבוקש ${ils(car.target_price)}` : ""}
            {" · "}{leads > 0 ? <Link href="/dealer/leads" className="textlink">{leads} פניות על הרכב</Link> : "אין פניות עדיין"}
          </p>
          {(() => {
            const ch = ((car.marketing ?? {}) as Marketing).channels ?? {};
            const keys = (Object.keys(ch) as ChannelKey[]).filter((k) => ch[k]!.status !== "draft");
            return keys.length > 0 && (
              <ul className="cf__chs">{keys.map((k) => <li key={k}><b>{channelDef(k).label}</b> <span className={`pch__st pch__st--${ch[k]!.status}`}>{PUB_STATUS_HE[ch[k]!.status]}{ch[k]!.simulated ? " · הדמיה" : ""}</span></li>)}</ul>
            );
          })()}
          {!sold && <Link href={`/dealer/publish?car=${car.id}`} className="btn btn--ghost btn--sm">מרכז פרסום: מודעות ליד2, פייסבוק, אינסטגרם ווואטסאפ</Link>}
          {(car.status === "ready" || car.status === "prep") && (
            <div className="editor__pub">
              {dealer.is_demo && <p className="demo-note">בחשבון הדמיה הפרסום מדומה: הרכב יעבור ל"מפורסם", אבל לא יופיע לקונים באתר.</p>}
              {missing.length > 0 ? (
                <p className="muted small">כדי לפרסם חסר: {missing.join(" · ")}</p>
              ) : (
                <>
                  <p className="muted small">המודעה תופיע באתר עם תג "סוחר מאומת", הטלפון של העסק וטופס השארת פרטים. לפני הפרסום נבדוק את מספר הרישוי מול משרד התחבורה.</p>
                  <button className="btn btn--primary btn--block" onClick={() => publish("publish")} disabled={pub.busy}>{pub.busy ? "מפרסם…" : `פרסום ב־${ils(car.target_price ?? 0)}`}</button>
                </>
              )}
              {pub.err && <p className="form-msg form-msg--err" role="alert">{pub.err}</p>}
            </div>
          )}
          {pub.preview && <p className="demo-note">✓ פורסם בהדמיה. בחשבון אמיתי הרכב היה עולה עכשיו לאתר.</p>}
        </section>

        {/* Details and photos */}
        <section className="editor__sec" id="cf-details">
          <h3>פרטים ותמונות</h3>
          <div className="field-pair">
            <label className="field"><span>מספר רישוי</span><input dir="ltr" autoComplete="off" spellCheck={false} defaultValue={car.plate ?? ""} onBlur={(e) => onPatch({ plate: e.target.value.trim() || null })} /></label>
            <label className="field"><span>ק״מ</span><input inputMode="numeric" defaultValue={fmt(car.km)} onBlur={(e) => onPatch({ km: n(e.target.value) })} /></label>
          </div>
          <div className="field-pair">
            <label className="field"><span>יד</span><input inputMode="numeric" defaultValue={car.hand ?? ""} onBlur={(e) => onPatch({ hand: n(e.target.value) })} /></label>
            <label className="field"><span>עיר</span><input defaultValue={car.city ?? ""} onBlur={(e) => onPatch({ city: e.target.value.trim() || null })} /></label>
          </div>
          <label className="field"><span>תיאור למודעה</span><textarea rows={3} defaultValue={car.description ?? ""} onBlur={(e) => onPatch({ description: e.target.value.trim() || null })} placeholder="טסט לשנה, טיפולים במוסך מורשה, שמור…" /></label>
          <div className="photos">
            {car.photos.map((u, i) => (
              <div key={u} className="photos__item">
                <img src={u} alt={`תמונה ${i + 1}`} loading="lazy" decoding="async" width={120} height={90} />
                <button className="icon-btn" aria-label="הסרת תמונה" onClick={() => onPatch({ photos: car.photos.filter((x) => x !== u) })}><X size={14} /></button>
              </div>
            ))}
            {car.photos.length < 12 && (
              <label className="photos__add">{uploading ? "מעלה…" : "+ תמונות"}<input type="file" accept="image/*" multiple hidden onChange={(e) => addPhotos(e.target.files)} /></label>
            )}
          </div>
          <p className="muted small">תמונות טובות הן הכלי הכי חזק להביא קונה לרכב: אור יום, רכב נקי, מכל הצדדים ומבפנים.</p>
          <label className="field"><span>הערות פנימיות</span><textarea rows={2} defaultValue={car.notes ?? ""} onBlur={(e) => onPatch({ notes: e.target.value.trim() || null })} /></label>
        </section>

        <footer className="editor__foot">
          <button className="textlink textlink--danger" onClick={async () => {
            if (!confirm("למחוק את הרכב מהמלאי?")) return;
            if (car.public_id) await publish("unpublish");
            await supabase()!.from("automoto_dealer_cars").delete().eq("id", car.id);
            onSaved();
          }}>מחיקת הרכב</button>
        </footer>
      </aside>
    </div>
  );
}
