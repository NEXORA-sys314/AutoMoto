"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { AgentDeal, AgentEvent, Proposal } from "@/lib/dealerAgent";
import { ils, makeHe } from "@/lib/i18n";
import { dealerFetch } from "../useDealer";
import { trackDeal, trackedIds } from "../track";
import { executeProposal } from "./execute";
import { supabase } from "@/lib/supabaseBrowser";
import { seedDemo } from "@/lib/demoSeed";

type Decision = "pending" | "busy" | "done" | "declined" | "failed";
interface Msg {
  who: "user" | "bot"; text: string;
  deals?: AgentDeal[]; proposals?: (Proposal & { state: Decision; result?: string; href?: string })[]; links?: { href: string; label: string }[];
}

const KEY = "automoto:agent-chat";
const SUGGEST = [
  "מצא לי 5 עסקאות עד 60 אלף עם סחירות טובה",
  "מה המצב בעסק החודש?",
  "אילו רכבים במלאי עומדים הכי הרבה זמן?",
  "נתח לי את העסקה הכי משתלמת עכשיו",
];

/** The conversation, kept for the browser session so the bubble and the full page share it. */
function loadMsgs(): Msg[] { try { return JSON.parse(sessionStorage.getItem(KEY) ?? "[]"); } catch { return []; } }
function saveMsgs(m: Msg[]) { try { sessionStorage.setItem(KEY, JSON.stringify(m.slice(-40))); } catch {} }

/** History for the model: plain text, consecutive turns of one side merged, decisions noted. */
function toHistory(msgs: Msg[]) {
  const out: { role: "user" | "assistant"; text: string }[] = [];
  for (const m of msgs) {
    let text = m.text;
    if (m.who === "bot") for (const p of m.proposals ?? []) if (p.state === "done" || p.state === "declined") text += `\n[${p.state === "done" ? "הסוחר אישר וזה בוצע" : "הסוחר דחה"}: ${p.title}]`;
    const role = m.who === "user" ? "user" : "assistant";
    if (!text.trim()) continue;
    if (out.length && out[out.length - 1].role === role) out[out.length - 1].text += `\n${text}`;
    else out.push({ role, text });
  }
  return out;
}

/** Bold (**x**), bullets and line breaks; everything else as plain text. */
function Rich({ text }: { text: string }) {
  return <>{text.split("\n").map((line, i) => {
    const parts = line.split(/(\*\*[^*]+\*\*)/g).map((p, j) => (p.startsWith("**") && p.endsWith("**") ? <b key={j}>{p.slice(2, -2)}</b> : p.replace(/^_(.*)_$/, "$1")));
    return line.trim() ? <p key={i} className={/^\s*[•\-*]\s/.test(line) ? "agent__li" : undefined}>{parts}</p> : null;
  })}</>;
}

// Browser dictation (free, Web Speech API). Not every browser has it; the button hides when missing.
type Rec = { lang: string; interimResults: boolean; continuous: boolean; start(): void; stop(): void; onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void; onend: () => void; onerror: () => void };
const speechCtor = () => (typeof window === "undefined" ? null : ((window as unknown as { SpeechRecognition?: new () => Rec; webkitSpeechRecognition?: new () => Rec }).SpeechRecognition ?? (window as unknown as { webkitSpeechRecognition?: new () => Rec }).webkitSpeechRecognition ?? null));

export default function AgentChat({ demo, full = false, onNavigate }: { demo: boolean; full?: boolean; onNavigate?: () => void }) {
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [tracked, setTracked] = useState<Map<string, string>>(new Map());
  const [listening, setListening] = useState(false);
  const [canSpeak, setCanSpeak] = useState(false);
  const rec = useRef<Rec | null>(null);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMsgs(loadMsgs()); setCanSpeak(!!speechCtor()); trackedIds().then(setTracked);
    // The demo account gets its sample inventory before the assistant reads it.
    const sb = supabase();
    if (demo && sb) seedDemo(sb).catch(() => {});
  }, [demo]);
  useEffect(() => { end.current?.scrollIntoView({ block: "end" }); }, [msgs, status]);
  const update = (fn: (m: Msg[]) => Msg[]) => setMsgs((m) => { const n = fn(m); saveMsgs(n); return n; });

  async function send(text: string) {
    const q = text.trim();
    if (!q || busy) return;
    setInput("");
    const base: Msg[] = [...msgs, { who: "user", text: q }];
    const bot: Msg = { who: "bot", text: "" };
    update(() => [...base, bot]);
    setBusy(true); setStatus("חושב…");
    const patchBot = (fn: (b: Msg) => Msg) => update((m) => { const c = [...m]; c[c.length - 1] = fn(c[c.length - 1]); return c; });
    try {
      const res = await dealerFetch("/api/dealer/agent", { history: toHistory(base), page: window.location.pathname + window.location.search });
      if (!res.ok || !res.body) { const e = await res.json().catch(() => ({})); throw new Error(e.error ?? "שגיאה"); }
      const reader = res.body.getReader(); const dec = new TextDecoder(); let buf = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        const lines = buf.split("\n"); buf = lines.pop() ?? "";
        for (const line of lines) {
          if (!line.trim()) continue;
          const e = JSON.parse(line) as AgentEvent;
          if (e.t === "status") setStatus(e.text);
          else if (e.t === "text") { setStatus(""); patchBot((b) => ({ ...b, text: b.text + e.delta })); }
          else if (e.t === "reset") patchBot((b) => ({ ...b, text: "" }));
          else if (e.t === "deals") patchBot((b) => ({ ...b, deals: [...(b.deals ?? []), ...e.items.filter((d) => !b.deals?.some((x) => x.id === d.id))].slice(0, 8) }));
          else if (e.t === "proposal") patchBot((b) => ({ ...b, proposals: [...(b.proposals ?? []), { ...e.proposal, state: "pending" }] }));
          else if (e.t === "link") patchBot((b) => ({ ...b, links: [...(b.links ?? []).filter((l) => l.href !== e.href), { href: e.href, label: e.label }] }));
          else if (e.t === "done") patchBot((b) => ({ ...b, text: e.reply }));
        }
      }
    } catch (err) {
      patchBot((b) => ({ ...b, text: err instanceof Error && err.message !== "שגיאה" ? err.message : "משהו השתבש. נסו שוב." }));
    } finally { setBusy(false); setStatus(""); }
  }

  async function decide(mi: number, pid: string, approve: boolean) {
    const setP = (state: Decision, result?: string, href?: string) => update((m) => m.map((x, i) => (i !== mi ? x : { ...x, proposals: x.proposals?.map((p) => (p.id === pid ? { ...p, state, result, href } : p)) })));
    if (!approve) return setP("declined");
    const p = msgs[mi].proposals?.find((x) => x.id === pid);
    if (!p) return;
    setP("busy");
    const r = await executeProposal(p);
    setP(r.ok ? "done" : "failed", r.message, r.href);
    if (r.ok) trackedIds().then(setTracked);
  }

  async function track(d: AgentDeal) {
    const id = await trackDeal(d);
    if (id) setTracked((t) => new Map(t).set(d.id, id));
  }

  function mic() {
    if (listening) { rec.current?.stop(); return; }
    const C = speechCtor();
    if (!C) return;
    const r = new C();
    r.lang = "he-IL"; r.interimResults = true; r.continuous = false;
    const before = input ? `${input} ` : "";
    r.onresult = (e) => setInput(before + Array.from(e.results).map((x) => x[0].transcript).join(""));
    r.onend = () => setListening(false);
    r.onerror = () => setListening(false);
    rec.current = r; setListening(true); r.start();
  }

  return (
    <div className={`agent ${full ? "agent--full" : ""}`}>
      <div className="agent__log" aria-live="polite">
        {msgs.length === 0 && (
          <div className="agent__hello">
            <p><b>שלום! אני העוזר של AutoMoto.</b></p>
            <p>אני מחפש עסקאות, מנתח רכבים, בודק את המלאי ואת מצב העסק. כל שינוי שאציע (מעקב, קנייה, משימה, הגדרות) יחכה לאישור שלכם.</p>
            {demo && <p className="muted small">חשבון הדמיה: הנתונים הם דוגמאות.</p>}
            <div className="chip-set">{SUGGEST.map((s) => <button key={s} type="button" className="chip" onClick={() => send(s)}>{s}</button>)}</div>
          </div>
        )}
        {msgs.map((m, i) => (
          <div key={i} className={`agent__msg agent__msg--${m.who}`}>
            {m.text && <div className="agent__bubble"><Rich text={m.text} /></div>}
            {!!m.deals?.length && (
              <div className="agent__deals">
                {m.deals.map((d) => (
                  <div key={d.id} className="agent__deal">
                    {d.imageUrl && <img src={d.imageUrl} alt="" loading="lazy" width={72} height={54} />}
                    <div>
                      <strong>{makeHe(d.make)} {d.model} {d.year}</strong>
                      <span className="muted">{ils(d.price)} · רווח ~{ils(d.net)} · סחירות {d.sell}{d.sample ? " · דוגמה" : ""}</span>
                      <span className="agent__dealacts">
                        <Link href={`/dealer/calculator?id=${encodeURIComponent(d.id)}`} className="textlink" onClick={onNavigate}>חישוב</Link>
                        {tracked.has(d.id) ? <span className="muted">✓ במעקב</span> : <button type="button" className="textlink" onClick={() => track(d)}>+ למעקב</button>}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
            {m.proposals?.map((p) => (
              <div key={p.id} className={`agent__prop is-${p.state}`}>
                <span className="agent__proptag">הצעה לאישור</span>
                <strong>{p.title}</strong>
                <ul>{p.lines.map((l) => <li key={l}>{l}</li>)}</ul>
                {p.state === "pending" && (
                  <div className="agent__propacts">
                    <button type="button" className="btn btn--primary btn--sm" onClick={() => decide(i, p.id, true)}>אישור</button>
                    <button type="button" className="btn btn--ghost btn--sm" onClick={() => decide(i, p.id, false)}>ביטול</button>
                  </div>
                )}
                {p.state === "busy" && <span className="muted">מבצע…</span>}
                {p.state === "declined" && <span className="muted">בוטל, לא שונה דבר</span>}
                {(p.state === "done" || p.state === "failed") && <span className={p.state === "done" ? "agent__ok" : "form-msg--err"}>{p.state === "done" ? "✓ " : ""}{p.result}{p.href && p.state === "done" && <> · <Link href={p.href} className="textlink" onClick={onNavigate}>לצפייה</Link></>}</span>}
              </div>
            ))}
            {!!m.links?.length && <div className="agent__links">{m.links.map((l) => <Link key={l.href} href={l.href} className="btn btn--ghost btn--sm" onClick={onNavigate}>{l.label} ←</Link>)}</div>}
          </div>
        ))}
        {busy && status && <div className="agent__status"><span className="agent__dots" aria-hidden><i /><i /><i /></span>{status}</div>}
        <div ref={end} />
      </div>
      <form className="agent__form" onSubmit={(e) => { e.preventDefault(); send(input); }}>
        <textarea rows={full ? 2 : 1} value={input} onChange={(e) => setInput(e.target.value)} maxLength={1500} aria-label="הודעה לעוזר"
          placeholder={listening ? "מקשיב…" : full ? "מה לבדוק? למשל: עסקאות עד 50 אלף בצפון" : "מה לבדוק?"}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(input); } }} />
        {canSpeak && <button type="button" className={`agent__mic ${listening ? "on" : ""}`} onClick={mic} aria-label={listening ? "עצירת הקלטה" : "הקלטה קולית"} aria-pressed={listening}>🎙</button>}
        <button className="btn btn--primary btn--sm" disabled={busy || input.trim().length < 2}>שליחה</button>
      </form>
      {msgs.length > 0 && !busy && <button type="button" className="agent__clear" onClick={() => update(() => [])}>שיחה חדשה</button>}
    </div>
  );
}
