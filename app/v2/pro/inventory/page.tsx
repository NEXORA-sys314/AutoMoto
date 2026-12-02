"use client";
import { useEffect, useState } from "react";
import { Icon } from "@/components/v2/icons";
import { useAi } from "@/components/v2/ProShell";
import { CARS, IMG, LEADS, LEAD_HE, LEAD_TONE, STATUS_HE, STATUS_TONE, doneTasks, expected, ils, invested, km, prep, realized, type SCar, type SStatus } from "@/components/v2/sample";

const COLS: SStatus[] = ["prep", "ready", "published", "sold"];
type Tab = "overview" | "details" | "prep" | "money" | "media" | "publish" | "leads";
const TABS: [Tab, string][] = [["overview", "סקירה"], ["details", "פרטי רכב"], ["prep", "הכנה והשבחה"], ["money", "כספים והוצאות"], ["media", "תמונות ומסמכים"], ["publish", "פרסום"], ["leads", "לידים"]];

function Record({ car, onClose }: { car: SCar; onClose: () => void }) {
  const ai = useAi();
  const [tab, setTab] = useState<Tab>("overview");
  const [tasks, setTasks] = useState(car.tasks);
  const leads = LEADS.filter((l) => l.car === car.id);
  const c = { ...car, tasks };
  const steps: SStatus[] = ["prep", "ready", "published", "sold"];
  const at = steps.indexOf(car.status);
  useEffect(() => { const k = (e: KeyboardEvent) => e.key === "Escape" && onClose(); window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [onClose]);

  return (
    <div className="drawer" role="dialog" aria-modal="true" aria-label={`תיק רכב ${car.make} ${car.model}`}>
      <div className="drawer__backdrop" onClick={onClose} />
      <section className="drawer__panel">
        <header className="drawer__head">
          <img src={car.img} alt="" />
          <div>
            <span className="badge" style={{ color: STATUS_TONE[car.status] }}><i className="dot" />{STATUS_HE[car.status]}</span>
            <h2>{car.make} {car.model} {car.year}</h2>
            <span className="small dim" dir="ltr">{car.plate}</span>
          </div>
          <button className="b b--ghost b--icon" onClick={onClose} aria-label="סגירה"><Icon name="x" /></button>
        </header>
        <div className="tabs" role="tablist">
          {TABS.map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>{l}{k === "leads" && leads.length ? <span className="count">{leads.length}</span> : null}{k === "prep" ? <span className="count">{doneTasks(c)}/{tasks.length}</span> : null}</button>)}
        </div>
        <div className="drawer__body">
          {tab === "overview" && (
            <>
              <div className="lifecycle">{steps.map((s, i) => <span key={s} className={i < at ? "done" : i === at ? "now" : ""}>{STATUS_HE[s]}</span>)}</div>
              <div className="stats">
                <div className="stat"><span className="stat__label">סך השקעה</span><b className="stat__value money">{ils(invested(c))}</b><span className="stat__sub">קנייה {ils(car.bought)} + הכנה {ils(prep(c))}</span></div>
                {car.status === "sold"
                  ? <div className="stat"><span className="stat__label">רווח בפועל</span><b className="stat__value money pos">{ils(realized(c))}</b><span className="stat__sub">נמכר ב־{ils(car.sold!)} · {car.soldAt}</span></div>
                  : <div className="stat"><span className="stat__label">רווח צפוי</span><b className="stat__value money pos">{ils(expected(c))}</b><span className="stat__sub">במחיר מכירה {ils(car.target)}</span></div>}
                <div className="stat"><span className="stat__label">לידים</span><b className="stat__value num">{leads.length}</b><span className="stat__sub">{leads.filter((l) => l.status === "new").length} חדשים</span></div>
              </div>
              <div className="panel"><div className="panel__head"><h3>מה הלאה</h3></div>
                <div className="panel__body small muted">{car.status === "prep" ? `נשארו ${tasks.length - doneTasks(c)} משימות הכנה לפני פרסום.` : car.status === "ready" ? "הרכב מוכן. אפשר לפרסם אותו באתר עם תג סוחר מאומת." : car.status === "published" ? "המודעה באוויר. לידים חדשים יופיעו בלשונית הלידים." : "העסקה נסגרה. הרכב נשמר בהיסטוריית המכירות."}</div></div>
            </>
          )}
          {tab === "details" && (
            <div className="grid2">
              <label className="field"><span>יצרן</span><input className="input" defaultValue={car.make} /></label>
              <label className="field"><span>דגם</span><input className="input" defaultValue={car.model} /></label>
              <label className="field"><span>שנתון</span><input className="input" defaultValue={car.year} /></label>
              <label className="field"><span>ק״מ</span><input className="input input--money" defaultValue={car.km.toLocaleString("he-IL")} /></label>
              <label className="field"><span>יד</span><input className="input" defaultValue={car.hand} /></label>
              <label className="field"><span>מספר רישוי</span><input className="input" dir="ltr" defaultValue={car.plate} /></label>
              <label className="field" style={{ gridColumn: "1 / -1" }}><span>הערות פנימיות</span><textarea className="input" rows={3} placeholder="מגיע עם היסטוריית טיפולים מלאה…" /></label>
            </div>
          )}
          {tab === "prep" && (
            <>
              <div className="progress" style={{ height: 6 }}><i style={{ width: `${(doneTasks(c) / Math.max(1, tasks.length)) * 100}%` }} /></div>
              <div className="tasks">
                {tasks.map((t) => (
                  <div key={t.id} className={`task ${t.done ? "done" : ""}`}>
                    <input type="checkbox" checked={t.done} aria-label={t.label} onChange={() => setTasks(tasks.map((x) => x.id === t.id ? { ...x, done: !x.done } : x))} style={{ width: 16, height: 16, accentColor: "var(--acc)" }} />
                    <span className="task__label">{t.label}</span>
                    <input className="input input--money" defaultValue={t.cost.toLocaleString("he-IL")} aria-label={`עלות ${t.label}`} />
                    <button className="b b--ghost b--icon b--sm" aria-label="מחיקה"><Icon name="x" size="sm" /></button>
                  </div>
                ))}
              </div>
              <div className="grid3" style={{ alignItems: "end" }}>
                <label className="field"><span>משימה</span><select className="select"><option>טסט והכנה לטסט</option><option>צבע / פחחות</option><option>אחר…</option></select></label>
                <label className="field"><span>עלות</span><input className="input input--money" placeholder="₪" /></label>
                <button className="b"><Icon name="plus" size="sm" />הוספה</button>
              </div>
            </>
          )}
          {tab === "money" && (
            <div className="panel panel--flush"><div className="table-wrap"><table className="t">
              <tbody>
                <tr><td>מחיר קנייה</td><td className="end money">{ils(car.bought)}</td></tr>
                {tasks.map((t) => <tr key={t.id}><td className="muted">{t.label}</td><td className="end money muted">{ils(t.cost)}</td></tr>)}
                <tr><td><b>סך השקעה</b></td><td className="end"><b className="money">{ils(invested(c))}</b></td></tr>
                <tr><td>{car.status === "sold" ? "נמכר ב־" : "מחיר מכירה מתוכנן"}</td><td className="end money">{ils(car.sold ?? car.target)}</td></tr>
                <tr><td><b>{car.status === "sold" ? "רווח בפועל" : "רווח צפוי"}</b></td><td className="end"><b className="money pos">{ils(car.status === "sold" ? realized(c) : expected(c))}</b></td></tr>
              </tbody></table></div></div>
          )}
          {tab === "media" && (
            <>
              <div className="photos">{[car.img, IMG.hero, car.img].map((s, i) => <img key={i} src={s} alt={`תמונה ${i + 1}`} />)}<label className="photo-add"><span><Icon name="upload" size="sm" /> העלאה</span><input type="file" hidden multiple accept="image/*" /></label></div>
              <div className="panel"><div className="panel__head"><h3>מסמכים</h3></div><div className="attn">
                <a href="#"><span className="attn__ic"><Icon name="doc" size="sm" /></span><div><strong>רישיון רכב</strong><span>הועלה 24.11</span></div></a>
                <a href="#"><span className="attn__ic"><Icon name="doc" size="sm" /></span><div><strong>הסכם רכישה</strong><span>הועלה 24.11</span></div></a>
              </div></div>
            </>
          )}
          {tab === "publish" && (
            <>
              <div className="panel"><div className="panel__body" style={{ display: "grid", gap: 10 }}>
                <div className="check"><Icon name="check" size="sm" className="pos" />מספר רישוי נבדק מול משרד התחבורה</div>
                <div className="check"><Icon name="check" size="sm" className="pos" />3 תמונות ומעלה</div>
                <div className="check"><Icon name="check" size="sm" className="pos" />מחיר מכירה {ils(car.target)}</div>
              </div></div>
              <label className="field"><span>תיאור למודעה</span><textarea className="input" rows={4} defaultValue={`${car.make} ${car.model} ${car.year}, ${km(car.km)}, יד ${car.hand}. טסט לשנה, טיפולים במוסך מורשה.`} /></label>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <button className="b b--acc"><Icon name="tag" size="sm" />{car.status === "published" ? "עדכון המודעה" : "פרסום באתר"}</button>
                <button className="b" onClick={() => ai.show(`תיאור מודעה · ${car.make} ${car.model}`)}><Icon name="ai" size="sm" className="acc" />ניסוח תיאור מנתוני הרכב</button>
              </div>
            </>
          )}
          {tab === "leads" && (
            leads.length ? (
              <div className="panel panel--flush"><div className="table-wrap"><table className="t"><tbody>
                {leads.map((l) => <tr key={l.id}><td><b>{l.name}</b><div className="small dim">{l.received} · {l.source}</div></td><td><span className={`badge badge--${LEAD_TONE[l.status]}`}>{LEAD_HE[l.status]}</span></td><td className="end"><div className="lead-actions" style={{ justifyContent: "flex-end" }}><a className="b b--sm b--icon" href="#" aria-label="טלפון"><Icon name="phone" size="sm" /></a><a className="b b--sm b--icon wa" href="#" aria-label="וואטסאפ"><Icon name="whatsapp" size="sm" /></a></div></td></tr>)}
              </tbody></table></div></div>
            ) : <p className="muted">אין עדיין לידים על הרכב הזה.</p>
          )}
        </div>
        <footer className="drawer__foot">
          <span className="autosave"><Icon name="check" size="sm" className="pos" />נשמר אוטומטית</span>
          <div style={{ display: "flex", gap: 8 }}>
            {car.status === "prep" && <button className="b b--acc b--sm"><Icon name="check" size="sm" />סימון כמוכן</button>}
            {car.status === "ready" && <button className="b b--acc b--sm" onClick={() => setTab("publish")}><Icon name="tag" size="sm" />לפרסום</button>}
            {car.status !== "sold" && <button className="b b--sm">סימון כנמכר</button>}
          </div>
        </footer>
      </section>
    </div>
  );
}

export default function Inventory() {
  const [view, setView] = useState<"board" | "table" | "plan">("board");
  const [open, setOpen] = useState<SCar | null>(null);
  const stock = CARS.filter((c) => c.status !== "sold");
  const openTasks = stock.flatMap((c) => c.tasks.filter((t) => !t.done).map((t) => ({ c, t })));
  const groups = openTasks.reduce<Record<string, { c: SCar; cost: number }[]>>((g, { c, t }) => { const k = t.label.split(" (")[0]; (g[k] ??= []).push({ c, cost: t.cost }); return g; }, {});

  return (
    <main className="workspace">
      <div className="ws-head">
        <div><h1>המלאי שלי</h1><p>כל רכב שקנית: מה הוא צריך, כמה השקעת וכמה תרוויח.</p></div>
        <div className="ws-head__actions">
          <div className="seg" role="group" aria-label="תצוגה">
            <button aria-pressed={view === "board"} onClick={() => setView("board")}><Icon name="kanban" size="sm" />לוח</button>
            <button aria-pressed={view === "table"} onClick={() => setView("table")}><Icon name="table" size="sm" />טבלה</button>
            <button aria-pressed={view === "plan"} onClick={() => setView("plan")}><Icon name="clock" size="sm" />תוכנית למחר <span className="dim">({openTasks.length})</span></button>
          </div>
          <button className="b b--acc"><Icon name="plus" size="sm" />הוספת רכב</button>
        </div>
      </div>

      <section className="stats">
        <div className="stat"><span className="stat__label">רכבים במלאי</span><b className="stat__value num">{stock.length}</b></div>
        <div className="stat"><span className="stat__label">הון במלאי</span><b className="stat__value money">{ils(stock.reduce((s, c) => s + invested(c), 0))}</b><span className="stat__sub">קנייה + הוצאות</span></div>
        <div className="stat"><span className="stat__label">רווח צפוי מהמלאי</span><b className="stat__value money pos">{ils(stock.reduce((s, c) => s + expected(c), 0))}</b></div>
        <div className="stat"><span className="stat__label">משימות פתוחות</span><b className="stat__value num">{openTasks.length}</b><span className="stat__sub">{ils(openTasks.reduce((s, x) => s + x.t.cost, 0))} בהוצאות צפויות</span></div>
      </section>

      {view === "board" && (
        <div className="kanban">
          {COLS.map((st) => {
            const col = CARS.filter((c) => c.status === st);
            return (
              <section key={st} className="kcol" aria-label={STATUS_HE[st]}>
                <div className="kcol__head"><i className="dot" style={{ color: STATUS_TONE[st] }} />{STATUS_HE[st]}<span className="count">{col.length}</span></div>
                <div className="kcol__sum"><span>{st === "sold" ? "רווח בפועל" : "רווח צפוי"}</span><b className="money pos">{ils(col.reduce((s, c) => s + (st === "sold" ? realized(c) : expected(c)), 0))}</b></div>
                <div className="kcol__body">
                  {col.map((c) => (
                    <button key={c.id} className="icard" onClick={() => setOpen(c)}>
                      <img src={c.img} alt="" />
                      <div className="icard__body">
                        <div className="icard__title"><strong>{c.make} {c.model} {c.year}</strong><span className="icard__plate">{c.plate}</span></div>
                        <div className="icard__nums"><span>השקעה</span><b className="money">{ils(invested(c))}</b></div>
                        <div className="icard__nums"><span>{st === "sold" ? "רווח בפועל" : "רווח צפוי"}</span><b className="money pos">{ils(st === "sold" ? realized(c) : expected(c))}</b></div>
                        {st !== "sold" && <div className="progress" aria-label={`${doneTasks(c)} מתוך ${c.tasks.length} משימות`}><i style={{ width: `${(doneTasks(c) / c.tasks.length) * 100}%` }} /></div>}
                        <div className="icard__foot"><span>{st === "sold" ? `נמכר ${c.soldAt}` : `${doneTasks(c)}/${c.tasks.length} משימות`}</span>{c.leads ? <span className="acc">{c.leads} לידים</span> : <span>נקנה {c.boughtAt}</span>}</div>
                      </div>
                    </button>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {view === "table" && (
        <section className="panel panel--flush"><div className="table-wrap"><table className="t">
          <thead><tr><th>רכב</th><th>סטטוס</th><th>הכנה</th><th className="end">קנייה</th><th className="end">הוצאות</th><th className="end">סך השקעה</th><th className="end">מכירה צפויה</th><th className="end">רווח</th></tr></thead>
          <tbody>
            {CARS.map((c) => (
              <tr key={c.id} onClick={() => setOpen(c)} style={{ cursor: "pointer" }}>
                <td><div className="carcell"><span className="thumb"><img src={c.img} alt="" /></span><div><strong>{c.make} {c.model} {c.year}</strong><span dir="ltr">{c.plate}</span></div></div></td>
                <td><span className="badge" style={{ color: STATUS_TONE[c.status] }}><i className="dot" />{STATUS_HE[c.status]}</span></td>
                <td style={{ minWidth: 110 }}><div className="progress"><i style={{ width: `${(doneTasks(c) / c.tasks.length) * 100}%` }} /></div><span className="small dim">{doneTasks(c)}/{c.tasks.length}</span></td>
                <td className="end money">{ils(c.bought)}</td><td className="end money muted">{ils(prep(c))}</td><td className="end money">{ils(invested(c))}</td>
                <td className="end money muted">{ils(c.sold ?? c.target)}</td><td className="end"><b className="money pos">{ils(c.status === "sold" ? realized(c) : expected(c))}</b></td>
              </tr>
            ))}
          </tbody></table></div></section>
      )}

      {view === "plan" && (
        <>
          <div className="plan">
            {Object.entries(groups).map(([label, list]) => (
              <section key={label} className="panel"><div className="panel__head"><h3>{label}</h3><span className="badge badge--acc">{list.length}</span></div>
                <div className="panel__body"><ul>{list.map(({ c, cost }) => <li key={c.id}><label className="check"><input type="checkbox" />{c.make} {c.model} <span className="dim" dir="ltr">{c.plate}</span></label><span className="money muted">{ils(cost)}</span></li>)}</ul></div></section>
            ))}
          </div>
          <div style={{ display: "flex", gap: 8 }}><button className="b"><Icon name="whatsapp" size="sm" className="wa" />שליחת התוכנית בוואטסאפ</button><button className="b b--ghost">העתקה</button></div>
        </>
      )}

      {open && <Record car={open} onClose={() => setOpen(null)} />}
    </main>
  );
}
