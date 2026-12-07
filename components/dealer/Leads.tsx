"use client";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "@/lib/supabaseBrowser";
import { LEAD_STATUS_HE, carTitle, type DealerCar, type LeadStatus } from "@/lib/dealerTypes";
import {
  DEFAULT_LEAD_SETTINGS, EVENT_HE, INTENT_HE, LEAD_CHANNEL_HE, LEVEL_HE, SOURCE_FOR,
  alternativesFor, awaitingReply, intents, interestScore, leadChannel, leadReminders, leadStats, suggestReplies, timeline, withEvent,
  type CrmLead, type LeadChannel, type LeadEventKind, type LeadSettings,
} from "@/lib/leads";
import type { ChannelAccounts } from "@/lib/marketing";
import { SITE_URL } from "@/lib/site";
import { ils, makeHe } from "@/lib/i18n";
import { dealerFetch, type Dealer } from "./useDealer";
import { seedDemo } from "@/lib/demoSeed";

const STATUSES: LeadStatus[] = ["new", "contacted", "meeting", "won", "lost"];
const OPEN: LeadStatus[] = ["new", "contacted", "meeting"];
const CHANNEL_KEYS = Object.keys(LEAD_CHANNEL_HE) as LeadChannel[];
type Filter = "waiting" | "open" | "meetings" | LeadStatus | "all";
const inDays = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); d.setHours(10, 0, 0, 0); return d.toISOString(); };
const intl = (p: string) => `972${p.replace(/\D/g, "").replace(/^0/, "")}`;
const localInput = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
const fmtAt = (iso: string) => new Date(iso).toLocaleString("he-IL", { weekday: "short", day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit" });

function when(iso: string): string {
  const d = new Date(iso), now = new Date();
  const days = Math.round((new Date(d).setHours(0, 0, 0, 0) - new Date(now).setHours(0, 0, 0, 0)) / 86400000);
  if (days === 0) return "היום";
  if (days === 1) return "מחר";
  if (days === -1) return "אתמול";
  return days < 0 ? `לפני ${-days} ימים` : `בעוד ${days} ימים`;
}

const SAMPLE_IN = [
  { name: "עומר דהן", phone: "0527771234", message: "היי, ראיתי את המודעה. הרכב עדיין זמין? אפשר לבוא לראות השבוע?" },
  { name: "נטע פרץ", phone: "0548882345", message: "כמה ק״מ בדיוק ויש טסט? מה המחיר הסופי?" },
  { name: "אלי ביטון", phone: "0509993456", message: "מעניין אותי. יש אפשרות למימון? יש לי גם רכב לטרייד" },
];

/** Section 18: every inquiry with its source, conversation, interest estimate, reminders, replies and conversion. */
export default function Leads({ dealer, carId }: { dealer: Dealer; carId?: string }) {
  const sb = supabase();
  const [leads, setLeads] = useState<CrmLead[] | null>(null);
  const [cars, setCars] = useState<DealerCar[]>([]);
  const [settings, setSettings] = useState<LeadSettings>(DEFAULT_LEAD_SETTINGS);
  const [accounts, setAccounts] = useState<ChannelAccounts>({});
  const [filter, setFilter] = useState<Filter>("open");
  const [carF, setCarF] = useState(carId ?? "");
  const [chF, setChF] = useState<LeadChannel | "">("");
  const [open, setOpen] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [f, setF] = useState({ name: "", phone: "", car: carId ?? "", channel: "phone" as LeadChannel, message: "" });
  const [err, setErr] = useState("");
  const [q, setQ] = useState("");

  const load = useCallback(async () => {
    if (!sb) return;
    if (dealer.is_demo) await seedDemo(sb);
    const [l, c, b] = await Promise.all([
      sb.from("automoto_leads").select("*").order("created_at", { ascending: false }),
      sb.from("automoto_dealer_cars").select("*").order("created_at", { ascending: false }),
      sb.from("automoto_business").select("lead_settings,channels").maybeSingle(),
    ]);
    if (l.error) { setErr("הטעינה נכשלה"); return; }
    setLeads((l.data ?? []) as CrmLead[]);
    setCars((c.data ?? []) as DealerCar[]);
    setSettings({ ...DEFAULT_LEAD_SETTINGS, ...((b.data?.lead_settings as LeadSettings) ?? {}) });
    setAccounts((b.data?.channels as ChannelAccounts) ?? {});
  }, [sb, dealer.is_demo]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { if (carId) setFilter("all"); }, [carId]);

  async function patch(id: string, p: Partial<CrmLead>) {
    setLeads((ls) => ls?.map((x) => (x.id === id ? { ...x, ...p } : x)) ?? ls);
    const { error } = await sb!.from("automoto_leads").update(p).eq("id", id);
    if (error) { setErr("השמירה נכשלה"); load(); }
  }
  /** Logs an event on the lead (and any status change with it). */
  function log(l: CrmLead, kind: LeadEventKind, text: string, extra: Partial<CrmLead> = {}, simulated?: boolean) {
    return patch(l.id, { history: withEvent(l, { kind, text, by: "dealer", simulated }), ...extra });
  }
  async function simulateIncoming() {
    const connected = (["yad2", "facebook", "instagram"] as const).filter((k) => accounts[k]?.connected);
    const ch: LeadChannel = connected[Math.floor(Math.random() * connected.length)] ?? "yad2";
    const stock = cars.filter((c) => c.status === "published" || c.status === "ready");
    const car = stock[Math.floor(Math.random() * stock.length)];
    const s = SAMPLE_IN[Math.floor(Math.random() * SAMPLE_IN.length)];
    const now = new Date().toISOString();
    const { error } = await sb!.from("automoto_leads").insert({ ...s, car_id: car?.id ?? null, source: SOURCE_FOR[ch], channel: ch, status: "new", history: [{ at: now, kind: "in", text: s.message, by: "system", simulated: true }] });
    if (error) setErr("ההוספה נכשלה"); else load();
  }

  const carById = useMemo(() => Object.fromEntries(cars.map((c) => [c.id, c])), [cars]);
  const stock = useMemo(() => cars.filter((c) => c.status !== "sold" && c.status !== "tracking"), [cars]);
  const all = leads ?? [];
  const reminders = useMemo(() => leadReminders(all), [all]);
  const stats = useMemo(() => leadStats(all), [all]);
  const waiting = all.filter(awaitingReply);
  const meetings = all.filter((l) => OPEN.includes(l.status) && l.meeting_at && new Date(l.meeting_at) >= new Date(new Date().setHours(0, 0, 0, 0)));
  const query = q.trim().toLowerCase();
  const scope = all.filter((l) => (!carF || l.car_id === carF) && (!chF || leadChannel(l) === chF)
    && (!query || l.name.toLowerCase().includes(query) || (l.phone ?? "").includes(query.replace(/\D/g, "") || "~") || (l.car_id && carById[l.car_id] ? carTitle(carById[l.car_id], makeHe).toLowerCase().includes(query) : false)));
  const shown = scope.filter((l) => filter === "all" ? true : filter === "open" ? OPEN.includes(l.status) : filter === "waiting" ? awaitingReply(l) : filter === "meetings" ? meetings.includes(l) : l.status === filter)
    .sort((a, b) => filter === "meetings" ? (a.meeting_at ?? "").localeCompare(b.meeting_at ?? "") : lastAt(b).localeCompare(lastAt(a)));
  const current = open ? all.find((l) => l.id === open) ?? null : null;
  // On a wide screen the newest conversation opens by itself, as in WhatsApp on desktop.
  useEffect(() => {
    if (open || !leads?.length || typeof window === "undefined" || !window.matchMedia("(min-width: 900px)").matches) return;
    setOpen(shown[0]?.id ?? null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leads]);

  if (!leads) return <div className="skeleton" style={{ height: 240 }} />;

  return (
    <div className="leads">
      <div className="hunt__bar">
        <div>
          <h1>ניהול לידים</h1>
          <p className="muted">כל הפניות במקום אחד: מאיפה הגיעו, על איזה רכב, מה נאמר, ומה הצעד הבא.</p>
        </div>
        <div className="leads__acts">
          {dealer.is_demo && <button className="btn btn--ghost btn--sm" onClick={simulateIncoming}>פנייה נכנסת (הדמיה)</button>}
          <button className="btn btn--primary btn--sm" onClick={() => setAdding(!adding)}>+ ליד חדש</button>
        </div>
      </div>
      {err && <p className="form-msg form-msg--err" role="alert">{err}</p>}

      <div className="inv-stats">
        <div><span>לידים פתוחים</span><b className="num">{all.filter((l) => OPEN.includes(l.status)).length}</b></div>
        <div className={waiting.length ? "is-warn" : ""}><span>ממתינים למענה</span><b className="num">{waiting.length}</b></div>
        <div><span>פגישות קרובות</span><b className="num">{meetings.length}</b></div>
        <div><span>שיעור סגירה</span><b className="num">{stats.conversion}%</b>{stats.medianFirstReplyHours !== null && <small className="muted">זמן מענה חציוני {stats.medianFirstReplyHours} ש׳</small>}</div>
      </div>

      {adding && (
        <form className="lead-add" onSubmit={async (e) => {
          e.preventDefault();
          const now = new Date().toISOString();
          const msg = f.message.trim() || null;
          const { error } = await sb!.from("automoto_leads").insert({ name: f.name.trim(), phone: f.phone.replace(/[\s-]/g, "") || null, car_id: f.car || null, source: SOURCE_FOR[f.channel], channel: f.channel, message: msg, history: msg ? [{ at: now, kind: "in", text: msg, by: "dealer" }] : [] });
          if (error) return setErr("השמירה נכשלה");
          setF({ name: "", phone: "", car: "", channel: "phone", message: "" }); setAdding(false); load();
        }}>
          <label className="field"><span>שם *</span><input required maxLength={60} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
          <label className="field"><span>טלפון</span><input type="tel" dir="ltr" maxLength={15} value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></label>
          <label className="field"><span>רכב</span>
            <select value={f.car} onChange={(e) => setF({ ...f, car: e.target.value })}><option value="">כללי</option>{stock.map((c) => <option key={c.id} value={c.id}>{carTitle(c, makeHe)}</option>)}</select>
          </label>
          <label className="field"><span>הגיע דרך</span>
            <select value={f.channel} onChange={(e) => setF({ ...f, channel: e.target.value as LeadChannel })}>{CHANNEL_KEYS.filter((k) => k !== "automoto").map((k) => <option key={k} value={k}>{LEAD_CHANNEL_HE[k]}</option>)}</select>
          </label>
          <label className="field lead-add__msg"><span>מה ביקש</span><input maxLength={1000} value={f.message} onChange={(e) => setF({ ...f, message: e.target.value })} /></label>
          <button className="btn btn--primary">שמירה</button>
        </form>
      )}

      {reminders.length > 0 && (
        <div className="leads-due" role="status">
          <strong>⏰ לטיפול היום</strong>
          <ul>{reminders.map((r) => <li key={r.leadId + r.kind}><button className="textlink" onClick={() => { setFilter("all"); setOpen(r.leadId); }}>{r.text}{r.at && r.kind === "meeting" ? `, ${fmtAt(r.at)}` : ""}</button></li>)}</ul>
        </div>
      )}

      {all.length === 0 ? (
        <div className="inv-empty">
          <h2>עוד אין פניות</h2>
          <p className="muted">כשרכב שלכם מפורסם באתר, קונים יכולים להשאיר פרטים והם נכנסים לכאן מיד. פניות מיד2, פייסבוק או טלפון מוסיפים ב"ליד חדש".</p>
        </div>
      ) : (
        <div className={`wa ${current ? "wa--chat" : ""}`}>
          <aside className="wa__list" aria-label="אנשי קשר">
            <div className="wa__search">
              <input type="search" placeholder="חיפוש שם, טלפון או רכב" value={q} onChange={(e) => setQ(e.target.value)} aria-label="חיפוש" />
            </div>
            <div className="wa__filters chip-set">
              <button className={`chip ${filter === "waiting" ? "on" : ""}`} onClick={() => setFilter("waiting")}>ממתינים ({waiting.length})</button>
              <button className={`chip ${filter === "open" ? "on" : ""}`} onClick={() => setFilter("open")}>פתוחים ({all.filter((l) => OPEN.includes(l.status)).length})</button>
              <button className={`chip ${filter === "meetings" ? "on" : ""}`} onClick={() => setFilter("meetings")}>פגישות ({meetings.length})</button>
              {STATUSES.slice(3).map((s) => <button key={s} className={`chip ${filter === s ? "on" : ""}`} onClick={() => setFilter(s)}>{LEAD_STATUS_HE[s]} ({all.filter((l) => l.status === s).length})</button>)}
              <button className={`chip ${filter === "all" ? "on" : ""}`} onClick={() => setFilter("all")}>הכול ({all.length})</button>
            </div>
            <div className="wa__selects">
              <select aria-label="סינון לפי רכב" value={carF} onChange={(e) => setCarF(e.target.value)}><option value="">כל הרכבים</option>{cars.filter((c) => all.some((l) => l.car_id === c.id)).map((c) => <option key={c.id} value={c.id}>{carTitle(c, makeHe)}</option>)}</select>
              <select aria-label="סינון לפי מקור" value={chF} onChange={(e) => setChF(e.target.value as LeadChannel | "")}><option value="">כל המקורות</option>{CHANNEL_KEYS.filter((k) => all.some((l) => leadChannel(l) === k)).map((k) => <option key={k} value={k}>{LEAD_CHANNEL_HE[k]}</option>)}</select>
            </div>
            {shown.length === 0 && <p className="muted small wa__none">אין שיחות בסינון הזה.</p>}
            <ul className="wa__contacts">
              {shown.map((l) => {
                const ev = timeline(l), lastEv = ev[ev.length - 1], car = l.car_id ? carById[l.car_id] : undefined, wait = awaitingReply(l);
                return (
                  <li key={l.id}>
                    <button className={`wa__contact ${open === l.id ? "on" : ""}`} onClick={() => setOpen(l.id)} aria-current={open === l.id}>
                      <Avatar name={l.name} />
                      <span className="wa__cmain">
                        <span className="wa__crow"><b>{l.name}</b><time className={wait ? "is-wait" : ""}>{clock(lastAt(l))}</time></span>
                        <span className="wa__crow">
                          <span className="wa__preview">{lastEv ? `${lastEv.kind === "out" ? "✓ " : lastEv.kind === "in" ? "" : `${EVENT_HE[lastEv.kind]}: `}${lastEv.text || EVENT_HE[lastEv.kind]}` : car ? carTitle(car, makeHe) : LEAD_CHANNEL_HE[leadChannel(l)]}</span>
                          {wait ? <i className="wa__badge" aria-label="ממתין למענה">1</i> : l.meeting_at && OPEN.includes(l.status) ? <i className="wa__meet" title={`פגישה ${fmtAt(l.meeting_at)}`}>📅</i> : null}
                        </span>
                        <span className="wa__cmeta">{car ? `🚗 ${carTitle(car, makeHe)} · ` : ""}{LEAD_CHANNEL_HE[leadChannel(l)]} · {LEAD_STATUS_HE[l.status]}</span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </aside>
          <section className="wa__pane">
            {current ? (
              <Chat key={current.id} l={current} car={current.car_id ? carById[current.car_id] : undefined} stock={stock} dealer={dealer} settings={settings} accounts={accounts}
                onBack={() => setOpen(null)} patch={(p) => patch(current.id, p)} log={(k, t, x, sim) => log(current, k, t, x, sim)} />
            ) : (
              <div className="wa__empty"><span aria-hidden>💬</span><p>בחרו שיחה מהרשימה</p></div>
            )}
          </section>
        </div>
      )}

      {stats.total > 0 && (
        <details className="leads-stats">
          <summary>מאיפה מגיעים הלקוחות ({stats.total} פניות)</summary>
          <div className="table-scroll">
            <table className="scen">
              <thead><tr><th>מקור</th><th>פניות</th><th>הגיעו לפגישה</th><th>נסגרו</th><th>שיעור סגירה</th></tr></thead>
              <tbody>{stats.channels.map((c) => <tr key={c.channel}><td>{LEAD_CHANNEL_HE[c.channel]}</td><td className="num">{c.leads}</td><td className="num">{c.meetings}</td><td className="num">{c.won}</td><td className="num">{c.rate}%</td></tr>)}</tbody>
            </table>
          </div>
          <p className="muted small">לפי הלידים שנרשמו במערכת. שיחות שלא נרשמו לא נספרות.{dealer.is_demo ? " בחשבון הדמיה הנתונים הם לדוגמה." : ""}</p>
        </details>
      )}
      <p className="muted small">אופן המענה (הצעת תשובות או שליחה אוטומטית) נקבע ב<Link href="/dealer/business" className="textlink">העסק שלי</Link>. כרגע: {settings.reply_mode === "auto" ? "שליחה אוטומטית בערוצים מחוברים" : "הצעת תשובות, אתם שולחים"}.</p>
    </div>
  );
}

const lastAt = (l: CrmLead) => { const ev = timeline(l); return ev[ev.length - 1]?.at ?? l.created_at; };
function clock(iso: string): string {
  const d = new Date(iso), now = new Date();
  if (d.toDateString() === now.toDateString()) return d.toLocaleTimeString("he-IL", { hour: "2-digit", minute: "2-digit" });
  const y = new Date(now); y.setDate(now.getDate() - 1);
  if (d.toDateString() === y.toDateString()) return "אתמול";
  return d.toLocaleDateString("he-IL", { day: "numeric", month: "numeric" });
}
const dayLabel = (iso: string) => { const w = when(iso); return w.startsWith("לפני") || w.startsWith("בעוד") ? new Date(iso).toLocaleDateString("he-IL", { weekday: "long", day: "numeric", month: "long" }) : w; };
const AV_COLORS = ["#0f766e", "#1d4ed8", "#7c3aed", "#b45309", "#be123c", "#15803d", "#0369a1", "#a21caf"];
function Avatar({ name, big }: { name: string; big?: boolean }) {
  const parts = name.trim().split(/\s+/);
  const init = (parts[0]?.[0] ?? "?") + (parts[1]?.[0] ?? "");
  let h = 0; for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return <span className={`wa__av ${big ? "wa__av--big" : ""}`} style={{ background: AV_COLORS[h % AV_COLORS.length] }} aria-hidden>{init}</span>;
}

/** One conversation, WhatsApp-style: the car it is about on top, the message history, ready replies and a composer. Details open in a side drawer. */
function Chat({ l, car, stock, dealer, settings, accounts, onBack, patch, log }: {
  l: CrmLead; car?: DealerCar; stock: DealerCar[]; dealer: Dealer; settings: LeadSettings; accounts: ChannelAccounts;
  onBack: () => void; patch: (p: Partial<CrmLead>) => void; log: (k: LeadEventKind, text: string, extra?: Partial<CrmLead>, simulated?: boolean) => void;
}) {
  const [reply, setReply] = useState("");
  const [note, setNote] = useState("");
  const [noteKind, setNoteKind] = useState<LeadEventKind>("note");
  const [info, setInfo] = useState(false);
  const [meet, setMeet] = useState(() => { const d = new Date(); d.setDate(d.getDate() + 1); d.setHours(17, 30, 0, 0); return localInput(d); });
  const [ai, setAi] = useState<{ busy?: boolean; msg?: string }>({});
  const interest = interestScore(l);
  const ch = leadChannel(l);
  const ev = timeline(l);
  const alts = alternativesFor(car, stock);
  const sugg = suggestReplies(l, car, dealer, alts);
  const overdue = l.follow_up_at && OPEN.includes(l.status) && new Date(l.follow_up_at) <= new Date(new Date().setHours(23, 59, 59, 999));
  const autoSend = settings.reply_mode === "auto" && dealer.is_demo && (ch === "yad2" || ch === "facebook" || ch === "instagram") && accounts[ch]?.connected;
  const link = car?.public_id && !dealer.is_demo ? `\n${SITE_URL}/car/${car.public_id}` : "";
  const bottom = useRef<HTMLDivElement>(null);
  useEffect(() => { bottom.current?.scrollIntoView({ block: "end" }); }, [ev.length]);

  function sent(text: string, simulated = false) {
    log("out", text, l.status === "new" ? { status: "contacted", follow_up_at: l.follow_up_at ?? inDays(1) } : {}, simulated);
    setReply("");
  }

  let lastDay = "";
  return (
    <div className={`wa__chat ${info ? "wa__chat--info" : ""}`}>
      <header className="wa__head">
        <button className="wa__back" onClick={onBack} aria-label="חזרה לרשימה">→</button>
        <Avatar name={l.name} />
        <button className="wa__who" onClick={() => setInfo(!info)} aria-expanded={info}>
          <b>{l.name}</b>
          <small>{LEAD_CHANNEL_HE[ch]} · {LEAD_STATUS_HE[l.status]} · עניין {LEVEL_HE[interest.level]}</small>
        </button>
        <div className="wa__hact">
          {l.phone && <a href={`tel:${l.phone}`} className="wa__icon" aria-label="התקשרות" onClick={() => log("call", "התקשרתי", l.status === "new" ? { status: "contacted" } : {})}>📞</a>}
          <button className="wa__icon" onClick={() => setInfo(!info)} aria-label="פרטי הליד" aria-pressed={info}>ⓘ</button>
        </div>
      </header>

      {car ? (
        <Link href={`/dealer/inventory?car=${car.id}`} className="wa__car">
          {car.photos[0] ? <img src={car.photos[0]} alt="" width={64} height={48} /> : <span className="wa__carph" aria-hidden>🚗</span>}
          <span><b>{carTitle(car, makeHe)}</b><small className="muted">{car.target_price ? ils(car.target_price) : "מחיר לא נקבע"}{car.km ? ` · ${car.km.toLocaleString("he-IL")} ק״מ` : ""}{car.plate ? <> · <span dir="ltr">{car.plate}</span></> : null}</small></span>
          <em>לתיק הרכב ←</em>
        </Link>
      ) : (
        <div className="wa__car wa__car--none"><span className="muted small">פנייה כללית, בלי רכב מסוים.</span><button className="textlink small" onClick={() => setInfo(true)}>שיוך רכב</button></div>
      )}

      <div className="wa__body">
        <div className="wa__msgs" role="log" aria-label="היסטוריית השיחה">
          {ev.length === 0 && <p className="wa__sys">עוד אין הודעות. כתבו ללקוח או רשמו שיחה.</p>}
          {ev.map((e, i) => {
            const d = new Date(e.at).toDateString();
            const sep = d !== lastDay ? <p className="wa__day" key={`d${i}`}><span>{dayLabel(e.at)}</span></p> : null;
            lastDay = d;
            const t = new Date(e.at).toLocaleTimeString("he-IL", { hour: "2-digit", minute: "2-digit" });
            if (e.kind === "in" || e.kind === "out") {
              return [sep, (
                <div key={i} className={`wa__msg wa__msg--${e.kind}`}>
                  <p>{e.text || "—"}</p>
                  <small>{e.simulated ? "הדמיה · " : ""}{t}{e.kind === "out" ? " ✓" : ""}</small>
                </div>
              )];
            }
            return [sep, <p key={i} className={`wa__sys wa__sys--${e.kind}`}><span>{e.kind === "call" ? "📞 " : e.kind === "meeting" ? "📅 " : e.kind === "note" ? "📝 " : ""}{EVENT_HE[e.kind]}{e.text ? `: ${e.text}` : ""} · {t}</span></p>];
          })}
          <div ref={bottom} />
        </div>

        <div className="wa__compose">
          <div className="wa__sugg">
            {sugg.map((s) => <button key={s.key} type="button" className="chip" onClick={() => setReply(s.text + (s.key === "visit" ? link : ""))}>{s.label}</button>)}
            <button type="button" className="chip" disabled={ai.busy} onClick={async () => {
              setAi({ busy: true });
              const r = await dealerFetch("/api/dealer/leadreply", { leadId: l.id });
              const d = await r.json().catch(() => ({}));
              if (r.ok && d.text) { setReply(d.text); setAi({ msg: "✦ נכתב מהשיחה ומתיק הרכב. קראו לפני שליחה." }); } else setAi({ msg: d.error ?? "לא זמין כרגע" });
            }}>{ai.busy ? "כותב…" : "✦ תשובה מותאמת"}</button>
          </div>
          {ai.msg && <p className="muted small wa__aimsg">{ai.msg}</p>}
          <div className="wa__input">
            <textarea rows={Math.min(5, Math.max(1, reply.split("\n").reduce((s, ln) => s + Math.max(1, Math.ceil(ln.length / 34)), 0)))} maxLength={1000} value={reply} onChange={(e) => setReply(e.target.value)} placeholder="הקלידו הודעה" aria-label="תשובה ללקוח" />
            {l.phone ? (
              <a href={`https://wa.me/${intl(l.phone)}?text=${encodeURIComponent(reply)}`} target="_blank" rel="noreferrer" className={`wa__send ${reply ? "" : "is-disabled"}`} aria-disabled={!reply} aria-label="שליחה בוואטסאפ"
                onClick={(e) => { if (!reply) { e.preventDefault(); return; } sent(reply); }}>➤</a>
            ) : (
              <button className="wa__send" disabled={!reply} aria-label="רישום כהודעה שנשלחה" onClick={() => sent(reply)}>➤</button>
            )}
          </div>
          <div className="wa__more">
            {autoSend && <button className="textlink small" disabled={!reply} onClick={() => sent(reply, true)}>שליחה ב{LEAD_CHANNEL_HE[ch]} (הדמיה)</button>}
            <button className="textlink small" disabled={!reply} onClick={() => navigator.clipboard?.writeText(reply)}>העתקה</button>
            <span className="muted small">{l.phone ? "השליחה פותחת את וואטסאפ אצלכם; המערכת לא שולחת בשמכם." : "אין טלפון: ההודעה נרשמת בהיסטוריה בלבד."}</span>
          </div>
        </div>
      </div>

      {info && (
        <aside className="wa__info" aria-label="פרטי הליד">
          <div className="wa__infohead"><Avatar name={l.name} big /><b>{l.name}</b>{l.phone && <span dir="ltr" className="muted">{l.phone}</span>}<button className="wa__icon wa__close" onClick={() => setInfo(false)} aria-label="סגירה">✕</button></div>
          <label className="field"><span>סטטוס</span>
            <select value={l.status} onChange={(e) => { const s = e.target.value as LeadStatus; log("status", LEAD_STATUS_HE[s], { status: s, ...(s === "won" || s === "lost" ? { follow_up_at: null } : {}) }); }}>
              {STATUSES.map((s) => <option key={s} value={s}>{LEAD_STATUS_HE[s]}</option>)}
            </select>
          </label>
          {OPEN.includes(l.status) && (
            <div className={`lead__follow ${overdue ? "is-due" : ""}`}>
              <span>{l.follow_up_at ? `תזכורת: ${when(l.follow_up_at)}` : "תזכורת לחזור:"}</span>
              <div>
                <button onClick={() => patch({ follow_up_at: inDays(1) })}>מחר</button>
                <button onClick={() => patch({ follow_up_at: inDays(3) })}>3 ימים</button>
                <button onClick={() => patch({ follow_up_at: inDays(7) })}>שבוע</button>
              </div>
            </div>
          )}
          {OPEN.includes(l.status) && (
            <div className="lead__meet">
              <label className="field"><span>{l.meeting_at ? `פגישה: ${fmtAt(l.meeting_at)}` : "קביעת פגישה"}</span><input type="datetime-local" value={meet} onChange={(e) => setMeet(e.target.value)} /></label>
              <button className="btn btn--ghost btn--sm" onClick={() => { const at = new Date(meet).toISOString(); log("meeting", `נקבעה פגישה ל־${fmtAt(at)}`, { status: "meeting", meeting_at: at, follow_up_at: at }); }}>{l.meeting_at ? "שינוי מועד" : "קביעה"}</button>
              {l.meeting_at && <button className="textlink small" onClick={() => log("meeting", "הפגישה בוטלה", { meeting_at: null, status: "contacted" })}>ביטול</button>}
            </div>
          )}
          <div className="lead__interest">
            <b>עניין משוער: {LEVEL_HE[interest.level]} ({interest.score})</b>
            {interest.why.length > 0 && <ul>{interest.why.map((w) => <li key={w}>{w}</li>)}</ul>}
            {intents(l).length > 0 && <p className="muted small">נושאים: {intents(l).map((i) => INTENT_HE[i]).join(", ")}</p>}
            <p className="muted small">הערכה לפי מה שנרשם בשיחה, לא תחזית.</p>
          </div>
          <form className="lead__log" onSubmit={(e) => { e.preventDefault(); if (!note.trim() && noteKind !== "call") return; log(noteKind, note.trim(), noteKind === "call" && l.status === "new" ? { status: "contacted" } : {}); setNote(""); }}>
            <select aria-label="סוג רישום" value={noteKind} onChange={(e) => setNoteKind(e.target.value as LeadEventKind)}>
              <option value="note">הערה</option><option value="call">שיחה שהתקיימה</option><option value="in">הלקוח כתב</option><option value="out">כתבתי ללקוח</option>
            </select>
            <input aria-label="תוכן" maxLength={500} placeholder={noteKind === "call" ? "על מה דיברתם" : "מה נאמר"} value={note} onChange={(e) => setNote(e.target.value)} />
            <button className="btn btn--ghost btn--sm">רישום</button>
          </form>
          <label className="field"><span>רכב</span>
            <select value={l.car_id ?? ""} onChange={(e) => patch({ car_id: e.target.value || null })}>
              <option value="">כללי</option>
              {[...stock, ...(car && !stock.includes(car) ? [car] : [])].map((c) => <option key={c.id} value={c.id}>{carTitle(c, makeHe)}</option>)}
            </select>
          </label>
          <label className="field"><span>מקור</span>
            <select value={ch} onChange={(e) => patch({ channel: e.target.value as LeadChannel })}>{CHANNEL_KEYS.map((k) => <option key={k} value={k}>{LEAD_CHANNEL_HE[k]}</option>)}</select>
          </label>
          {car && <p className="small"><Link href={`/dealer/inventory?car=${car.id}`} className="textlink">לתיק הרכב</Link> · <Link href={`/dealer/publish?car=${car.id}`} className="textlink">מרכז פרסום</Link></p>}
          {alts.length > 0 && (
            <div className="lead__alts">
              <b>רכבים חלופיים מהמלאי</b>
              <ul>{alts.map((a) => <li key={a.id}>{carTitle(a, makeHe)} <span className="muted">{a.target_price ? ils(a.target_price) : ""}</span></li>)}</ul>
            </div>
          )}
          <input className="lead__notes" aria-label="הערות קבועות" placeholder="הערות קבועות (למשל: מגיע עם מכונאי)" defaultValue={l.notes ?? ""} maxLength={2000} onBlur={(e) => e.target.value !== (l.notes ?? "") && patch({ notes: e.target.value || null })} />
        </aside>
      )}
    </div>
  );
}
