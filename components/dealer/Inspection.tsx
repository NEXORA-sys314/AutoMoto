"use client";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabaseBrowser";
import { logAction } from "@/lib/actions";
import { CAR_STATUS_HE, carTitle, newTaskId, taskCost, type DealerCar, type PrepTask } from "@/lib/dealerTypes";
import {
  CONF_HE, DEFECTS, ESTIMATE_SOURCE, PHOTO_SLOTS, PRIORITY_HE, REPAIR_COVERS, costFactor, customRepair, expectedMaintenance, nearTermRisks, repairFor, repairTasks, repairsRange, repairsTotal,
  type CarAnalysis, type ForecastItem, type InspectionFinding, type Inspection as Insp, type PhotoSlot, type RepairItem,
} from "@/lib/repairs";
import { computeDeal, fourValues } from "@/lib/dealMath";
import { COST_PRESETS } from "@/lib/flip";
import { overheadPerCar, SYSTEM_DEFAULTS, type BusinessSettings } from "@/lib/business";
import { ils, makeHe } from "@/lib/i18n";
import { dealerFetch, type Dealer } from "./useDealer";
import { loadBusiness } from "./businessClient";
import { uploadPhoto } from "./photoUpload";
import { useDictation } from "./useDictation";

const n = (v: string) => { const x = parseInt(v.replace(/[^\d]/g, ""), 10); return Number.isFinite(x) ? x : 0; };
interface Value { estimate: number; low: number; high: number; floor: number; recommended: number }

/**
 * Inspection and repairs for one car file: guided photos (or free upload), notes or dictation, visual
 * findings from the assistant, a repair table the dealer edits, expected maintenance and near-term risks,
 * and what it all does to the deal. Saved on the car file; included items become prep tasks, so the
 * profit in the inventory and the calculator update without entering anything twice.
 */
export default function Inspection({ dealer, carId }: { dealer: Dealer; carId?: string }) {
  const sb = supabase();
  const [car, setCar] = useState<DealerCar | null | undefined>(undefined);
  const [insp, setInsp] = useState<Insp>({ photos: [] });
  const [repairs, setRepairs] = useState<RepairItem[]>([]);
  const [maint, setMaint] = useState<ForecastItem[]>([]);
  const [biz, setBiz] = useState<BusinessSettings | null>(null);
  const [value, setValue] = useState<Value | null>(null);
  const [busy, setBusy] = useState<"" | "upload" | "ai" | "save">("");
  const [msg, setMsg] = useState<{ kind: "ok" | "err" | "info"; text: string } | null>(null);
  const [dirty, setDirty] = useState(false);
  const [pick, setPick] = useState("");
  const [custom, setCustom] = useState({ label: "", cost: "" });
  const dict = useDictation((t) => { setInsp((x) => ({ ...x, notes: t })); setDirty(true); });

  const load = useCallback(async () => {
    if (!sb || !carId) { setCar(null); return; }
    const [{ data }, b] = await Promise.all([sb.from("automoto_dealer_cars").select("*").eq("id", carId).maybeSingle(), loadBusiness(sb)]);
    setBiz(b.settings);
    if (!data) { setCar(null); return; }
    const c = data as DealerCar;
    setCar(c);
    const a = (c.analysis ?? {}) as CarAnalysis;
    setInsp(a.inspection ?? { photos: [] });
    setRepairs(a.repairs ?? []);
    setMaint(a.maintenance ?? expectedMaintenance(c, (a.repairs ?? []).map((r) => r.key)));
    // Market value for the deal impact: the listing it came from, or the car as described.
    const res = await dealerFetch("/api/dealer/flip", c.listing_id && !c.listing_id.startsWith("manual-") ? { id: c.listing_id } : { car: { make: c.make, model: c.model, year: c.year, km: c.km ?? undefined, hand: c.hand ?? undefined } }).catch(() => null);
    if (res?.ok) setValue((await res.json()).value);
    else if (c.listing_id) {
      const r2 = await dealerFetch("/api/dealer/flip", { car: { make: c.make, model: c.model, year: c.year, km: c.km ?? undefined, hand: c.hand ?? undefined } }).catch(() => null);
      if (r2?.ok) setValue((await r2.json()).value);
    }
  }, [sb, carId]);
  useEffect(() => { load(); }, [load]);

  const total = repairsTotal(repairs), range = repairsRange(repairs);
  const maintTotal = maint.filter((m) => m.include).reduce((s, m) => s + Math.round((m.low + m.high) / 2), 0);
  const risks = useMemo(() => (car ? nearTermRisks(car) : []), [car]);
  const factor = useMemo(() => (car ? costFactor(car) : null), [car]);

  const setR = (fn: (r: RepairItem[]) => RepairItem[]) => { setRepairs(fn); setDirty(true); };
  const addDefect = (key: string, opts: Parameters<typeof repairFor>[2] = { from: "dealer" }) => {
    if (!car) return;
    const r = repairFor(key, car, opts);
    if (r) setR((rs) => [...rs, r]);
  };

  async function addPhotos(files: FileList | null, slot: PhotoSlot) {
    if (!files?.length) return;
    setBusy("upload"); setMsg(null);
    const added: { slot: PhotoSlot; url: string }[] = [];
    for (const f of [...files].slice(0, slot === "gallery" ? 12 : 1)) { const u = await uploadPhoto(f); if (u) added.push({ slot, url: u }); }
    setBusy("");
    if (!added.length) return setMsg({ kind: "err", text: "ההעלאה נכשלה" });
    setInsp((x) => ({ ...x, photos: [...(slot === "gallery" ? x.photos : x.photos.filter((p) => p.slot !== slot)), ...added].slice(0, 16) }));
    setDirty(true);
  }

  async function analyse() {
    if (!car || !insp.photos.length) return;
    setBusy("ai"); setMsg({ kind: "info", text: "מנתח את התמונות…" });
    const res = await dealerFetch("/api/dealer/inspect", { car: { make: car.make, model: car.model, year: car.year, km: car.km }, photos: insp.photos, notes: insp.notes }).catch(() => null);
    const d = res ? await res.json().catch(() => ({})) : {};
    setBusy("");
    if (!res?.ok) return setMsg({ kind: "err", text: d.error ?? "הניתוח נכשל" });
    setInsp((x) => ({ ...x, ai: d, at: new Date().toISOString() }));
    // Findings join the repair table (one row per defect type; the dealer's own rows stay).
    setR((rs) => {
      const keep = rs.filter((r) => r.from === "dealer");
      const fromAi = (d.findings as InspectionFinding[])
        .map((f) => repairFor(f.key, car, { from: "inspection", label: f.label, confidence: f.confidence, note: f.photo ? `תמונה ${f.photo}` : undefined }))
        .filter((r): r is RepairItem => !!r && !keep.some((k) => k.key === r.key));
      return [...keep, ...fromAi];
    });
    setMsg({ kind: "ok", text: d.findings.length ? `נמצאו ${d.findings.length} ליקויים נראים לעין. בדקו ועדכנו את הטבלה.` : "לא נמצאו ליקויים נראים לעין בתמונות." });
  }

  async function save() {
    if (!sb || !car) return;
    setBusy("save");
    const analysis: CarAnalysis = { ...((car.analysis ?? {}) as CarAnalysis), inspection: insp, repairs, maintenance: maint };
    // Included repairs and maintenance become prep tasks; other tasks stay as they are.
    const old = car.tasks.filter((t) => t.key.startsWith("repair:"));
    const tasks: PrepTask[] = [
      ...car.tasks.filter((t) => !t.key.startsWith("repair:")),
      ...repairTasks(repairs, maint).map((t) => { const o = old.find((x) => x.key === t.key); return { id: o?.id ?? newTaskId(), ...t, done: o?.done ?? false, actual: o?.actual ?? null }; }),
    ];
    const { error } = await sb.from("automoto_dealer_cars").update({ analysis, tasks, updated_at: new Date().toISOString() }).eq("id", car.id);
    setBusy("");
    if (error) return setMsg({ kind: "err", text: "השמירה נכשלה" });
    await logAction(sb, "car.inspection", { type: "car", id: car.id }, { repairs: repairs.length, total, photos: insp.photos.length });
    setCar({ ...car, analysis: analysis as Record<string, unknown>, tasks });
    setDirty(false);
    setMsg({ kind: "ok", text: "נשמר בתיק הרכב. התיקונים שסומנו נוספו לתוכנית ההכנה." });
  }

  if (car === undefined) return <div className="skeleton" style={{ height: 300 }} />;
  if (!car) return <div className="inv-empty"><h2>לא נמצא תיק רכב</h2><p className="muted">פותחים בדיקה מתוך עסקה במעקב או רכב במלאי.</p><Link href="/dealer/tracked" className="btn btn--primary">לעסקאות במעקב</Link></div>;

  const vals = value ? fourValues(value, total) : null;
  const buy = car.bought_price ?? car.source?.price ?? null;
  const sale = car.target_price ?? value?.recommended ?? null;
  const days = biz?.target_days ?? SYSTEM_DEFAULTS.target_days;
  const base = sale && buy ? { sale, buy, days, financeRate: biz?.finance_rate ?? SYSTEM_DEFAULTS.finance_rate, dailyCost: biz?.daily_cost ?? 0, overhead: biz ? overheadPerCar(biz) ?? 0 : 0, targetProfit: biz?.target_profit ?? SYSTEM_DEFAULTS.target_profit } : null;
  // Prep beyond the repairs: the car file's own tasks, or until there are any, the basic items every car
  // needs (test, polish, wash, transfer, ads), minus what a repair already covers.
  const ownPrep = car.tasks.filter((t) => !t.key.startsWith("repair:")).reduce((s, t) => s + taskCost(t), 0);
  const covered = new Set(repairs.filter((r) => r.include).map((r) => REPAIR_COVERS[r.key]));
  const basicPrep = ["test", "polish", "wash", "transfer", "ads"].filter((k) => !covered.has(k)).reduce((s, k) => s + (COST_PRESETS.find((c) => c.key === k)?.amount ?? 0), 0);
  const otherPrep = ownPrep || basicPrep;
  const before = base ? computeDeal({ ...base, prep: otherPrep }) : null;
  const after = base ? computeDeal({ ...base, prep: otherPrep + total + maintTotal }) : null;
  const photoOf = (slot: string) => insp.photos.find((p) => p.slot === slot);
  const gallery = insp.photos.filter((p) => p.slot === "gallery");

  return (
    <div className="insp">
      <div className="hunt__bar"><div>
        <h1>בדיקת רכב ותיקונים</h1>
        <p className="muted">{carTitle(car, makeHe)} · {CAR_STATUS_HE[car.status]}{car.km ? ` · ${car.km.toLocaleString("he-IL")} ק״מ` : ""} · <Link href={car.status === "tracking" ? "/dealer/tracked" : `/dealer/inventory?car=${car.id}`} className="textlink">חזרה לתיק</Link></p>
      </div></div>
      {dealer.is_demo && <p className="demo-note">חשבון הדמיה. כל מחירי התיקונים כאן להמחשה בלבד.</p>}

      <section className="biz__block">
        <h2>1. תמונות</h2>
        <p className="muted">צלמו לפי הזוויות, או העלו מהגלריה. כל התמונות נשמרות בתיק הרכב.</p>
        <div className="insp__slots">
          {PHOTO_SLOTS.map((s) => {
            const p = photoOf(s.key);
            return (
              <label key={s.key} className={`insp__slot ${p ? "has" : ""}`}>
                {p ? <img src={p.url} alt={s.label} loading="lazy" /> : <span aria-hidden>📷</span>}
                <small>{s.label}</small>
                <input type="file" accept="image/*" capture="environment" hidden onChange={(e) => addPhotos(e.target.files, s.key)} />
              </label>
            );
          })}
        </div>
        <div className="insp__gallery">
          {gallery.map((p, i) => (
            <span key={p.url} className="insp__thumb"><img src={p.url} alt={`תמונה ${i + 1}`} loading="lazy" /><button type="button" onClick={() => { setInsp((x) => ({ ...x, photos: x.photos.filter((q) => q.url !== p.url) })); setDirty(true); }} aria-label="הסרת תמונה">✕</button></span>
          ))}
          <label className="btn btn--ghost btn--sm">{busy === "upload" ? "מעלה…" : "+ העלאה מהגלריה"}<input type="file" accept="image/*" multiple hidden onChange={(e) => addPhotos(e.target.files, "gallery")} /></label>
        </div>
        <label className="field"><span>הערות, תיאור או הקלטה (לא חובה)</span>
          <span className="insp__notes">
            <textarea className="input" rows={3} maxLength={2000} value={insp.notes ?? ""} onChange={(e) => { setInsp({ ...insp, notes: e.target.value }); setDirty(true); }} placeholder="למשל: רעש קל בבלימה, המוכר אומר שהטיפול האחרון לפני שנה" />
            {dict.supported && <button type="button" className={`agent__mic ${dict.listening ? "on" : ""}`} onClick={() => dict.toggle(insp.notes ? `${insp.notes} ` : "")} aria-label={dict.listening ? "עצירת הקלטה" : "הקלטה קולית"} aria-pressed={dict.listening}>🎙</button>}
          </span>
        </label>
        <div className="insp__acts">
          <button type="button" className="btn btn--primary" onClick={analyse} disabled={!insp.photos.length || busy !== ""}>{busy === "ai" ? "מנתח…" : "✦ ניתוח התמונות"}</button>
          <span className="muted small">העוזר מזהה רק פגמים שנראים בתמונות. הוא לא מאבחן תקלות מכניות.</span>
        </div>
        {msg && <p className={`form-msg ${msg.kind === "err" ? "form-msg--err" : ""}`} role={msg.kind === "err" ? "alert" : undefined}>{msg.text}</p>}
        {insp.ai && (
          <div className="insp__ai">
            <p>{insp.ai.summary}</p>
            {!!insp.ai.missing.length && <><b>כדאי להוסיף:</b><ul>{insp.ai.missing.map((m) => <li key={m}>{m}</li>)}</ul></>}
          </div>
        )}
      </section>

      <section className="biz__block">
        <h2>2. תיקונים</h2>
        <div className="insp__add">
          <select className="input" value={pick} onChange={(e) => setPick(e.target.value)} aria-label="סימון ליקוי">
            <option value="">סימון ליקוי…</option>
            {DEFECTS.map((d) => <option key={d.key} value={d.key}>{d.label}</option>)}
          </select>
          <button type="button" className="btn btn--ghost btn--sm" disabled={!pick} onClick={() => { addDefect(pick); setPick(""); }}>הוספה</button>
          <input className="input" placeholder="תיקון אחר" value={custom.label} maxLength={60} onChange={(e) => setCustom({ ...custom, label: e.target.value })} />
          <input className="input num" placeholder="₪" inputMode="numeric" value={custom.cost} onChange={(e) => setCustom({ ...custom, cost: e.target.value })} />
          <button type="button" className="btn btn--ghost btn--sm" disabled={!custom.label.trim()} onClick={() => { setR((rs) => [...rs, customRepair(custom.label.trim(), n(custom.cost))]); setCustom({ label: "", cost: "" }); }}>הוספה</button>
        </div>
        {repairs.length === 0 ? <p className="muted">עוד אין תיקונים. נתחו תמונות או סמנו ליקויים.</p> : (
          <div className="table-scroll">
            <table className="rep">
              <thead><tr><th scope="col">נכלל</th><th scope="col">ליקוי ותיקון</th><th scope="col">עדיפות</th><th scope="col">טווח</th><th scope="col">עלות לעסקה</th><th scope="col"><span className="sr-only">הסרה</span></th></tr></thead>
              <tbody>
                {(["safety", "economic", "cosmetic"] as const).flatMap((pr) => repairs.filter((r) => r.priority === pr)).map((r) => (
                  <tr key={r.id} className={r.include ? "" : "is-off"}>
                    <td><input type="checkbox" checked={r.include} onChange={(e) => setR((rs) => rs.map((x) => (x.id === r.id ? { ...x, include: e.target.checked } : x)))} aria-label={`לכלול את ${r.defect}`} /></td>
                    <td>
                      <b>{r.defect}</b><small>{r.repair}{r.note ? ` · ${r.note}` : ""} · {r.from === "inspection" ? "מהבדיקה" : "סומן ידנית"} · {CONF_HE[r.confidence]}</small>
                      {r.needsPro && <small className="rep__pro">⚠ חשד לליקוי בטיחותי או מכני: נדרשת בדיקה מקצועית לפני שסומכים על ההערכה</small>}
                    </td>
                    <td><span className={`rep__pr rep__pr--${r.priority}`}>{PRIORITY_HE[r.priority]}</span></td>
                    <td className="num">{r.low === r.high ? ils(r.low) : `${ils(r.low)}–${ils(r.high)}`}</td>
                    <td><input className="input num rep__cost" inputMode="numeric" value={r.cost.toLocaleString("he-IL")} onChange={(e) => setR((rs) => rs.map((x) => (x.id === r.id ? { ...x, cost: n(e.target.value), edited: true } : x)))} aria-label={`עלות ${r.defect}`} />{r.edited && <small>שונה לרכב זה</small>}</td>
                    <td><button type="button" className="icon-btn" onClick={() => setR((rs) => rs.filter((x) => x.id !== r.id))} aria-label={`הסרת ${r.defect}`}>✕</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="insp__total">סה״כ תיקונים שנכללו: <b className="num">{ils(total)}</b>{range.low !== range.high && <span className="muted"> (טווח {ils(range.low)}–{ils(range.high)})</span>}</p>
        <p className="muted small">מקור: {ESTIMATE_SOURCE}. עודכן {"12/2026"}.{factor && factor.why.length ? ` התאמה לרכב הזה: ${factor.why.join(", ")} (פי ${factor.factor}).` : ""} מחירים להמחשה בלבד.</p>
      </section>

      <section className="biz__block">
        <h2>3. תחזוקה צפויה וסיכונים</h2>
        <p className="muted">לא נכלל בעלות אלא אם מסמנים. פריט שכבר מופיע כתיקון לא מוצג כאן שוב, כדי שלא ייספר פעמיים.</p>
        <ul className="insp__maint">
          {maint.map((m) => (
            <li key={m.key}>
              <label className="check"><input type="checkbox" checked={m.include} onChange={(e) => { setMaint((ms) => ms.map((x) => (x.key === m.key ? { ...x, include: e.target.checked } : x))); setDirty(true); }} /> <b>{m.label}</b></label>
              <span className="muted">{m.when} · {CONF_HE[m.confidence]}</span>
              <span className="num">{ils(m.low)}–{ils(m.high)}</span>
            </li>
          ))}
          {!maint.length && <li className="muted">אין פריטי תחזוקה צפויים בטווח הקרוב לפי הקילומטראז׳.</li>}
        </ul>
        {risks.length > 0 && (<>
          <h3 className="biz__sub">סיכונים אפשריים בטווח הקרוב</h3>
          <ul className="insp__risks">{risks.map((r) => <li key={r.label}><b>{r.label}</b> · {r.why}. <span className="muted">מה לבדוק: {r.check}</span></li>)}</ul>
          <p className="muted small">אלה סיכונים כלליים לפי גיל וקילומטראז׳, לא אבחנה של הרכב הזה. אין לנו עדיין היסטוריית טיפולים מאומתת.</p>
        </>)}
      </section>

      <section className="biz__block">
        <h2>4. מה זה עושה לעסקה</h2>
        {vals ? (
          <div className="biz__box"><dl>
            <div><dt>שווי תקין</dt><dd className="num">{ils(vals.normal)}</dd></div>
            <div><dt>שווי נוכחי (אחרי תיקונים)</dt><dd className="num">{vals.current !== null ? ils(vals.current) : "—"}</dd></div>
            <div><dt>מכירה מהירה</dt><dd className="num">{ils(vals.quick)}</dd></div>
            {before && after && <>
              <div><dt>רווח אחרי תקורה, בלי התיקונים</dt><dd className="num">{ils(before.afterOverhead)}</dd></div>
              <div><dt>רווח אחרי תקורה, עם התיקונים</dt><dd className={`num ${after.afterOverhead < 0 ? "neg" : ""}`}><b>{ils(after.afterOverhead)}</b></dd></div>
              <div><dt>{car.bought_price ? "מחיר הקנייה" : "מחיר מבוקש"}</dt><dd className="num">{ils(buy!)}</dd></div>
            </>}
          </dl></div>
        ) : <p className="muted">טוען שווי שוק…</p>}
        {before && <p className="muted small">כולל {ownPrep ? `משימות הכנה אחרות בתיק (${ils(ownPrep)})` : `הכנה בסיסית (טסט, ניקוי, העברה ופרסום: ${ils(basicPrep)})`}, ימים, מימון ותקורה מהגדרות העסק. לפני מס.</p>}
        {!buy && <p className="muted small">כשיהיה מחיר קנייה או מחיר מבוקש, יוצג גם הרווח.</p>}
        {car.listing_id && !car.listing_id.startsWith("manual-") && <Link href={`/dealer/calculator?id=${encodeURIComponent(car.listing_id)}`} className="textlink">פתיחה במחשבון העסקה (התיקונים נכנסים אוטומטית) ←</Link>}
      </section>

      <div className="biz__save">
        <button className="btn btn--primary" onClick={save} disabled={!dirty || busy !== ""}>{busy === "save" ? "שומר…" : "שמירה בתיק הרכב"}</button>
        {dirty && <span className="muted small">יש שינויים שלא נשמרו</span>}
      </div>
    </div>
  );
}
