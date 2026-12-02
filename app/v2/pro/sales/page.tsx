"use client";
import { useState } from "react";
import { Icon } from "@/components/v2/icons";
import { useAi } from "@/components/v2/ProShell";
import { CARS, LEADS, LEAD_HE, LEAD_TONE, carById, ils, invested, prep, realized, type SLeadStatus } from "@/components/v2/sample";

type Tab = "listings" | "leads" | "sold";
const OPEN: SLeadStatus[] = ["new", "contacted", "meeting"];

export default function Sales() {
  const ai = useAi();
  const [tab, setTab] = useState<Tab>("leads");
  const [status, setStatus] = useState<"open" | SLeadStatus | "all">("open");
  const [car, setCar] = useState("all");
  const live = CARS.filter((c) => c.status === "published");
  const sold = CARS.filter((c) => c.status === "sold");
  const leads = LEADS.filter((l) => (status === "all" ? true : status === "open" ? OPEN.includes(l.status) : l.status === status) && (car === "all" || l.car === car));
  const due = LEADS.filter((l) => l.overdue || (l.follow === "היום" && OPEN.includes(l.status)));

  return (
    <main className="workspace">
      <div className="ws-head">
        <div><h1>מכירות ולידים</h1><p>מודעות באוויר, פניות של קונים ומכירות שנסגרו, באותו מקום.</p></div>
        <div className="ws-head__actions">
          <button className="b" onClick={() => ai.show("לידים פתוחים")}><Icon name="ai" size="sm" className="acc" />סכם פניות פתוחות</button>
          <button className="b b--acc"><Icon name="plus" size="sm" />ליד חדש</button>
        </div>
      </div>

      <section className="stats">
        <div className="stat"><span className="stat__label">מודעות פעילות</span><b className="stat__value num">{live.length}</b></div>
        <div className="stat"><span className="stat__label">לידים פתוחים</span><b className="stat__value num">{LEADS.filter((l) => OPEN.includes(l.status)).length}</b><span className="stat__sub">{LEADS.filter((l) => l.status === "new").length} חדשים</span></div>
        <div className="stat"><span className="stat__label">לחזור היום</span><b className="stat__value num acc">{due.length}</b></div>
        <div className="stat"><span className="stat__label">רווח בפועל החודש</span><b className="stat__value money pos">{ils(sold.reduce((s, c) => s + realized(c), 0))}</b><span className="stat__sub">{sold.length} מכירות</span></div>
      </section>

      <div className="tabs" role="tablist">
        <button role="tab" aria-selected={tab === "listings"} onClick={() => setTab("listings")}>מודעות פעילות <span className="count">{live.length}</span></button>
        <button role="tab" aria-selected={tab === "leads"} onClick={() => setTab("leads")}>לידים <span className="count">{LEADS.filter((l) => OPEN.includes(l.status)).length}</span></button>
        <button role="tab" aria-selected={tab === "sold"} onClick={() => setTab("sold")}>נמכרו <span className="count">{sold.length}</span></button>
      </div>

      {tab === "leads" && (
        <>
          {due.length > 0 && <div className="panel" style={{ borderColor: "rgba(255,120,0,.35)" }}><div className="panel__body" style={{ display: "flex", gap: 10, alignItems: "center" }}><Icon name="clock" className="acc" /><span><b>לחזור היום:</b> <span className="muted">{due.map((l) => l.name).join(", ")}</span></span></div></div>}
          <section className="panel panel--flush">
            <div className="hunt-bar">
              <div className="chips" role="group" aria-label="סטטוס">
                {(["open", "new", "contacted", "meeting", "won", "lost", "all"] as const).map((s) => (
                  <button key={s} className="chip" aria-pressed={status === s} onClick={() => setStatus(s)}>{s === "open" ? "פתוחים" : s === "all" ? "הכול" : LEAD_HE[s]}</button>
                ))}
              </div>
              <select className="select" style={{ width: 200, height: 32 }} value={car} onChange={(e) => setCar(e.target.value)} aria-label="סינון לפי רכב">
                <option value="all">כל הרכבים</option>{CARS.filter((c) => c.status !== "sold").map((c) => <option key={c.id} value={c.id}>{c.make} {c.model} {c.year}</option>)}
              </select>
            </div>
            <div className="table-wrap"><table className="t">
              <thead><tr><th>שם</th><th>רכב</th><th>מקור</th><th>התקבל</th><th>סטטוס</th><th>מעקב</th><th>הערות</th><th className="end">פעולה</th></tr></thead>
              <tbody>
                {leads.map((l) => { const c = carById(l.car); return (
                  <tr key={l.id}>
                    <td><b>{l.name}</b><div className="small dim" dir="ltr" style={{ textAlign: "end" }}>{l.phone}</div></td>
                    <td><div className="carcell"><span className="thumb"><img src={c.img} alt="" /></span><span>{c.make} {c.model}</span></div></td>
                    <td className="muted">{l.source}</td><td className="muted small">{l.received}</td>
                    <td><span className={`badge badge--${LEAD_TONE[l.status]}`}>{LEAD_HE[l.status]}</span></td>
                    <td className={l.overdue ? "neg" : l.follow === "היום" ? "acc" : "muted"}>{l.follow}</td>
                    <td className="muted small" style={{ whiteSpace: "normal", maxWidth: 240 }}>{l.note ?? "—"}</td>
                    <td className="end"><div className="lead-actions" style={{ justifyContent: "flex-end" }}>
                      <a className="b b--sm b--icon" href={`tel:${l.phone}`} aria-label={`התקשרות ל${l.name}`}><Icon name="phone" size="sm" /></a>
                      <a className="b b--sm wa" href="#"><Icon name="whatsapp" size="sm" />וואטסאפ</a>
                    </div></td>
                  </tr>); })}
              </tbody></table></div>
          </section>
        </>
      )}

      {tab === "listings" && (
        <section className="panel panel--flush"><div className="table-wrap"><table className="t">
          <thead><tr><th>רכב</th><th>סטטוס פרסום</th><th>פורסם</th><th className="end">מחיר מבוקש</th><th>לידים</th><th className="end"></th></tr></thead>
          <tbody>
            {live.map((c) => (
              <tr key={c.id}>
                <td><div className="carcell"><span className="thumb"><img src={c.img} alt="" /></span><div><strong>{c.make} {c.model} {c.year}</strong><span dir="ltr">{c.plate}</span></div></div></td>
                <td><span className="badge badge--pos"><i className="dot" />באוויר · סוחר מאומת</span></td>
                <td className="muted small">לפני 5 ימים</td><td className="end money">{ils(c.target)}</td>
                <td><span className="badge badge--acc">{LEADS.filter((l) => l.car === c.id).length} לידים</span></td>
                <td className="end"><div className="lead-actions" style={{ justifyContent: "flex-end" }}><a className="b b--sm" href="#"><Icon name="external" size="sm" />למודעה</a><button className="b b--sm" onClick={() => ai.show(`תיאור מודעה · ${c.make} ${c.model}`)}><Icon name="ai" size="sm" className="acc" />תיאור</button></div></td>
              </tr>
            ))}
          </tbody></table></div>
          <div className="hunt-bar" style={{ borderTop: "1px solid var(--bd-soft)", borderBottom: 0 }}><span className="small dim">נתוני צפיות יוצגו כאן רק כשיהיו נתונים אמיתיים.</span></div>
        </section>
      )}

      {tab === "sold" && (
        <section className="panel panel--flush"><div className="table-wrap"><table className="t">
          <thead><tr><th>רכב</th><th>תאריך מכירה</th><th className="end">קנייה</th><th className="end">הוצאות</th><th className="end">מחיר מכירה</th><th className="end">רווח בפועל</th></tr></thead>
          <tbody>
            {sold.map((c) => (
              <tr key={c.id}>
                <td><div className="carcell"><span className="thumb"><img src={c.img} alt="" /></span><div><strong>{c.make} {c.model} {c.year}</strong><span dir="ltr">{c.plate}</span></div></div></td>
                <td className="muted">{c.soldAt}</td><td className="end money">{ils(c.bought)}</td><td className="end money muted">{ils(prep(c))}</td>
                <td className="end money">{ils(c.sold!)}</td><td className="end"><b className={`money ${realized(c) >= 0 ? "pos" : "neg"}`}>{ils(realized(c))}</b></td>
              </tr>
            ))}
            <tr><td><b>סה״כ</b></td><td /><td className="end money">{ils(sold.reduce((s, c) => s + c.bought, 0))}</td><td className="end money muted">{ils(sold.reduce((s, c) => s + prep(c), 0))}</td><td className="end money">{ils(sold.reduce((s, c) => s + (c.sold ?? 0), 0))}</td><td className="end"><b className="money pos">{ils(sold.reduce((s, c) => s + realized(c), 0))}</b></td></tr>
          </tbody></table></div>
          <div className="hunt-bar" style={{ borderTop: "1px solid var(--bd-soft)", borderBottom: 0 }}><span className="small dim">השקעה כוללת ברכבים שנמכרו: {ils(sold.reduce((s, c) => s + invested(c), 0))}</span></div>
        </section>
      )}
    </main>
  );
}
