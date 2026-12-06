"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabaseBrowser";
import { LEAD_SOURCE_HE, LEAD_STATUS_HE, carTitle, type DealerCar, type Lead, type LeadStatus } from "@/lib/dealerTypes";
import { SITE_URL } from "@/lib/site";
import { makeHe } from "@/lib/i18n";
import type { Dealer } from "./useDealer";
import { seedDemo } from "@/lib/demoSeed";

const STATUSES: LeadStatus[] = ["new", "contacted", "meeting", "won", "lost"];
const OPEN: LeadStatus[] = ["new", "contacted", "meeting"];
const endOfToday = () => { const d = new Date(); d.setHours(23, 59, 59, 999); return d; };
const inDays = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); d.setHours(10, 0, 0, 0); return d.toISOString(); };
const intl = (p: string) => `972${p.replace(/\D/g, "").replace(/^0/, "")}`;

function when(iso: string): string {
  const d = new Date(iso), now = new Date();
  const days = Math.round((new Date(d).setHours(0, 0, 0, 0) - new Date(now).setHours(0, 0, 0, 0)) / 86400000);
  if (days === 0) return "היום";
  if (days === 1) return "מחר";
  if (days === -1) return "אתמול";
  return days < 0 ? `לפני ${-days} ימים` : `בעוד ${days} ימים`;
}

/** Step 6: every inquiry in one list, with a status, a follow-up reminder and a ready WhatsApp message. */
export default function Leads({ dealer }: { dealer: Dealer }) {
  const sb = supabase();
  const [leads, setLeads] = useState<Lead[] | null>(null);
  const [cars, setCars] = useState<DealerCar[]>([]);
  const [filter, setFilter] = useState<LeadStatus | "open" | "all">("open");
  const [adding, setAdding] = useState(false);
  const [f, setF] = useState({ name: "", phone: "", car: "", source: "phone", message: "" });
  const [err, setErr] = useState("");

  const load = useCallback(async () => {
    if (!sb) return;
    if (dealer.is_demo) await seedDemo(sb);
    const [l, c] = await Promise.all([
      sb.from("automoto_leads").select("*").order("created_at", { ascending: false }),
      sb.from("automoto_dealer_cars").select("id,make,model,year,photos,public_id,status,target_price").order("created_at", { ascending: false }),
    ]);
    if (l.error) { setErr("הטעינה נכשלה"); return; }
    setLeads((l.data ?? []) as Lead[]);
    setCars((c.data ?? []) as DealerCar[]);
  }, [sb, dealer.is_demo]);
  useEffect(() => { load(); }, [load]);

  async function patch(id: string, p: Partial<Lead>) {
    setLeads((ls) => ls?.map((x) => (x.id === id ? { ...x, ...p } : x)) ?? ls);
    const { error } = await sb!.from("automoto_leads").update(p).eq("id", id);
    if (error) { setErr("השמירה נכשלה"); load(); }
  }
  async function addSamples() {
    const car = (i: number) => cars[i % Math.max(1, cars.length)]?.id ?? null;
    const ago = (h: number) => new Date(Date.now() - h * 3600e3).toISOString();
    const { error } = await sb!.from("automoto_leads").insert([
      { name: "אבי כהן", phone: "0521234567", message: "הרכב עדיין זמין? אפשר לבוא לראות מחר בערב?", source: "site", status: "new", car_id: car(0), created_at: ago(1) },
      { name: "מירב לוי", phone: "0549876543", message: "מה המחיר הסופי? יש טסט?", source: "whatsapp", status: "contacted", car_id: car(1), follow_up_at: new Date().toISOString(), created_at: ago(26) },
      { name: "יוסי מזרחי", phone: "0505551234", source: "phone", status: "meeting", car_id: car(2), follow_up_at: inDays(1), notes: "מגיע עם המכונאי שלו. להכין היסטוריית טיפולים.", created_at: ago(50) },
      { name: "דנה אברהם", phone: "0533334444", message: "מעוניינת, אבל צריכה לדבר עם בעלי", source: "site", status: "contacted", car_id: car(0), follow_up_at: inDays(-1), created_at: ago(80) },
    ]);
    if (error) setErr("ההוספה נכשלה"); else load();
  }

  const carById = useMemo(() => Object.fromEntries(cars.map((c) => [c.id, c])), [cars]);
  const all = leads ?? [];
  const due = all.filter((l) => OPEN.includes(l.status) && l.follow_up_at && new Date(l.follow_up_at) <= endOfToday());
  const shown = all.filter((l) => (filter === "all" ? true : filter === "open" ? OPEN.includes(l.status) : l.status === filter));
  const count = (s: LeadStatus) => all.filter((l) => l.status === s).length;

  function waText(l: Lead) {
    const c = l.car_id ? carById[l.car_id] : undefined;
    const name = c ? carTitle(c, makeHe) : "הרכב";
    const link = c?.public_id && !dealer.is_demo ? `\n${SITE_URL}/car/${c.public_id}` : "";
    return `היי ${l.name.split(" ")[0]}, כאן ${dealer.contact_name} מ${dealer.business_name} לגבי ה${name}. שולח לך תמונות ופרטים${link}\nמתי נוח לך לבוא לראות?`;
  }

  if (!leads) return <div className="skeleton" style={{ height: 240 }} />;

  return (
    <div className="leads">
      <div className="hunt__bar">
        <div>
          <h1>לידים</h1>
          <p className="muted">ליד חם לא מחכה. עונים מהר, שולחים תמונות בוואטסאפ, וקובעים תזכורת לחזור.</p>
        </div>
        <button className="btn btn--primary btn--sm" onClick={() => setAdding(!adding)}>+ ליד חדש</button>
      </div>
      {err && <p className="form-msg form-msg--err" role="alert">{err}</p>}

      {adding && (
        <form className="lead-add" onSubmit={async (e) => {
          e.preventDefault();
          const { error } = await sb!.from("automoto_leads").insert({ name: f.name.trim(), phone: f.phone.replace(/[\s-]/g, "") || null, car_id: f.car || null, source: f.source, message: f.message.trim() || null });
          if (error) return setErr("השמירה נכשלה");
          setF({ name: "", phone: "", car: "", source: "phone", message: "" }); setAdding(false); load();
        }}>
          <label className="field"><span>שם *</span><input required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
          <label className="field"><span>טלפון</span><input type="tel" dir="ltr" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></label>
          <label className="field"><span>רכב</span>
            <select value={f.car} onChange={(e) => setF({ ...f, car: e.target.value })}><option value="">כללי</option>{cars.filter((c) => c.status !== "sold").map((c) => <option key={c.id} value={c.id}>{carTitle(c, makeHe)}</option>)}</select>
          </label>
          <label className="field"><span>הגיע דרך</span>
            <select value={f.source} onChange={(e) => setF({ ...f, source: e.target.value })}><option value="phone">שיחה</option><option value="whatsapp">וואטסאפ</option><option value="manual">אחר</option></select>
          </label>
          <label className="field lead-add__msg"><span>מה ביקש</span><input value={f.message} onChange={(e) => setF({ ...f, message: e.target.value })} /></label>
          <button className="btn btn--primary">שמירה</button>
        </form>
      )}

      {due.length > 0 && (
        <div className="leads-due">
          <strong>⏰ לחזור היום ({due.length}):</strong> {due.map((l) => l.name).join(", ")}
        </div>
      )}

      <div className="chip-set leads-filter">
        <button className={`chip ${filter === "open" ? "on" : ""}`} onClick={() => setFilter("open")}>פתוחים ({all.filter((l) => OPEN.includes(l.status)).length})</button>
        {STATUSES.map((s) => <button key={s} className={`chip ${filter === s ? "on" : ""}`} onClick={() => setFilter(s)}>{LEAD_STATUS_HE[s]} ({count(s)})</button>)}
        <button className={`chip ${filter === "all" ? "on" : ""}`} onClick={() => setFilter("all")}>הכול ({all.length})</button>
      </div>

      {all.length === 0 && (
        <div className="inv-empty">
          <h2>עוד אין פניות</h2>
          <p className="muted">כשרכב שלכם מפורסם באתר, קונים יכולים להשאיר פרטים והם נכנסים לכאן מיד. שיחות שמגיעות מבחוץ מוסיפים ב"ליד חדש".</p>
          {dealer.is_demo && <button className="btn btn--ghost" onClick={addSamples}>הוספת 4 לידים לדוגמה</button>}
        </div>
      )}

      <div className="lead-list">
        {shown.map((l) => {
          const c = l.car_id ? carById[l.car_id] : undefined;
          const overdue = l.follow_up_at && OPEN.includes(l.status) && new Date(l.follow_up_at) <= endOfToday();
          return (
            <article key={l.id} className={`lead lead--${l.status}`}>
              <div className="lead__main">
                <div className="lead__top">
                  <strong>{l.name}</strong>
                  <span className="muted">{LEAD_SOURCE_HE[l.source]} · {when(l.created_at)}</span>
                </div>
                {c && <p className="lead__car">🚗 {carTitle(c, makeHe)}</p>}
                {l.message && <p className="lead__msg">“{l.message}”</p>}
                <input className="lead__notes" aria-label="הערות" placeholder="הערות (למשל: מגיע עם יועץ / מכונאי)" defaultValue={l.notes ?? ""} onBlur={(e) => e.target.value !== (l.notes ?? "") && patch(l.id, { notes: e.target.value || null })} />
              </div>
              <div className="lead__side">
                <select aria-label="סטטוס" value={l.status} onChange={(e) => patch(l.id, { status: e.target.value as LeadStatus, ...(["won", "lost"].includes(e.target.value) ? { follow_up_at: null } : {}) })}>
                  {STATUSES.map((s) => <option key={s} value={s}>{LEAD_STATUS_HE[s]}</option>)}
                </select>
                {OPEN.includes(l.status) && (
                  <div className={`lead__follow ${overdue ? "is-due" : ""}`}>
                    <span>{l.follow_up_at ? `לחזור ${when(l.follow_up_at)}` : "לחזור:"}</span>
                    <div>
                      <button onClick={() => patch(l.id, { follow_up_at: inDays(1) })}>מחר</button>
                      <button onClick={() => patch(l.id, { follow_up_at: inDays(3) })}>3 ימים</button>
                      <button onClick={() => patch(l.id, { follow_up_at: inDays(7) })}>שבוע</button>
                    </div>
                  </div>
                )}
                {l.phone && (
                  <div className="lead__contact">
                    <a href={`tel:${l.phone}`} className="btn btn--ghost btn--sm">📞 התקשרות</a>
                    <a href={`https://wa.me/${intl(l.phone)}?text=${encodeURIComponent(waText(l))}`} target="_blank" rel="noreferrer" className="btn btn--wa btn--sm"
                      onClick={() => l.status === "new" && patch(l.id, { status: "contacted", follow_up_at: l.follow_up_at ?? inDays(1) })}>וואטסאפ</a>
                  </div>
                )}
              </div>
            </article>
          );
        })}
      </div>
      <p className="muted small">טיפים מהשטח: שולחים לקונה תמונות בוואטסאפ מיד אחרי השיחה, כדי שהמספר שלכם יישאר אצלו. אם הקונה מגיע עם "יועץ" (מכונאי, קרוב משפחה), כדאי לדעת את זה מראש ולענות גם לו, לפני שמגיעים למחיר.</p>
    </div>
  );
}
