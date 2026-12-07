"use client";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabaseBrowser";
import { CAR_STATUS_HE, carTitle, type DealerCar, type Lead } from "@/lib/dealerTypes";
import {
  CHANNELS, DEFAULT_OPTIONS, DEFAULT_TEMPLATE, EMPHASIS, POST_TIMES, PUB_STATUS_HE, STYLE_HE, TEMPLATE_FIELDS,
  adFacts, buildAd, channelDef, fillTemplate, leadsByChannel, marketingTips, nextSlot, unsupportedNumbers,
  type AdOptions, type AdStyle, type AdTemplate, type ChannelAccounts, type ChannelKey, type Emphasis, type Marketing,
} from "@/lib/marketing";
import { ils, makeHe } from "@/lib/i18n";
import { channelReach, publishChannel, removeChannel } from "./publishing";
import { uploadPhoto } from "./photoUpload";
import { dealerFetch, type Dealer } from "./useDealer";

type Draft = { title: string; text: string; warnings?: string[] };
type Value = { estimate: number; low: number; high: number; comparables: number } | null;
const n = (v: string) => { const x = parseInt(v.replace(/[^\d]/g, ""), 10); return Number.isFinite(x) ? x : null; };
const localInput = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
const when = (iso?: string | null) => (iso ? new Date(iso).toLocaleString("he-IL", { day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit" }) : "");
const OWN_PHOTO = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/automoto-photos/`;
const mk = (c: DealerCar) => (c.marketing ?? {}) as Marketing;

/** Sections 9, 14, 15: ads for every channel from the car file, publishing, scheduling, price updates and results. */
export default function PublishCenter({ dealer, carId }: { dealer: Dealer; carId?: string }) {
  const sb = supabase();
  const [cars, setCars] = useState<DealerCar[] | null>(null);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [accounts, setAccounts] = useState<ChannelAccounts>({});
  const [templates, setTemplates] = useState<AdTemplate[]>([]);
  const [sel, setSel] = useState<string | null>(carId ?? null);
  const [err, setErr] = useState("");

  const load = useCallback(async () => {
    if (!sb) return;
    const [{ data: cs, error }, { data: ls }, { data: biz }] = await Promise.all([
      sb.from("automoto_dealer_cars").select("*").in("status", ["bought", "prep", "ready", "published"]).order("updated_at", { ascending: false }),
      sb.from("automoto_leads").select("*").not("car_id", "is", null),
      sb.from("automoto_business").select("channels,ad_templates").maybeSingle(),
    ]);
    if (error) return setErr("הטעינה נכשלה");
    setLeads((ls ?? []) as Lead[]);
    setAccounts(((biz?.channels as ChannelAccounts) ?? {}));
    setTemplates(((biz?.ad_templates as AdTemplate[]) ?? []));
    const list = (cs ?? []) as DealerCar[];
    setCars(list);
    setSel((s) => s && list.some((c) => c.id === s) ? s : (list.find((c) => c.status === "ready") ?? list.find((c) => c.status === "published") ?? list[0])?.id ?? null);
  }, [sb]);
  useEffect(() => { load(); }, [load]);

  async function saveCar(id: string, p: Partial<DealerCar>) {
    setCars((cs) => cs?.map((c) => (c.id === id ? { ...c, ...p } : c)) ?? cs);
    const { public_id: _skip, ...rest } = p; void _skip;
    const { error } = await sb!.from("automoto_dealer_cars").update({ ...rest, updated_at: new Date().toISOString() }).eq("id", id);
    if (error) setErr("השמירה נכשלה");
  }
  async function saveBiz(patch: { channels?: ChannelAccounts; ad_templates?: AdTemplate[] }) {
    const { data: u } = await sb!.auth.getUser();
    if (!u.user) return;
    const { error } = await sb!.from("automoto_business").upsert({ user_id: u.user.id, ...patch, updated_at: new Date().toISOString() });
    if (error) setErr("השמירה נכשלה");
  }

  // Scheduled posts that are due run when the center opens (connected and site channels; manual ones only remind).
  useEffect(() => {
    if (!cars) return;
    const now = Date.now();
    (async () => {
      for (const c of cars) {
        const ch = mk(c).channels ?? {};
        let car = c; let changed = false; let patch: Partial<DealerCar> = {};
        for (const k of Object.keys(ch) as ChannelKey[]) {
          const p = ch[k]!;
          if (p.status !== "scheduled" || !p.scheduledAt || new Date(p.scheduledAt).getTime() > now) continue;
          if (channelReach(k, dealer, accounts) === "manual") continue;
          const r = await publishChannel(car, k, dealer, accounts, { title: p.title, text: p.text });
          car = { ...car, marketing: r.marketing as Record<string, unknown>, ...(r.patch ?? {}) }; patch = { ...patch, ...(r.patch ?? {}) }; changed = true;
        }
        if (changed) await saveCar(c.id, { marketing: car.marketing, ...patch });
      }
    })();
    // Run once per load of the car list.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cars?.length]);

  const car = cars?.find((c) => c.id === sel) ?? null;

  if (!cars) return <div className="skeleton" style={{ height: 240 }} />;

  return (
    <div className="pubc">
      <div className="hunt__bar">
        <div>
          <h1>מרכז פרסום</h1>
          <p className="muted">מודעה לכל ערוץ מתוך תיק הרכב, פרסום, תזמון ועדכון מחיר ממקום אחד.</p>
        </div>
      </div>
      {dealer.is_demo && <p className="demo-note">חשבון הדמיה: פרסום ביד2, פייסבוק ואינסטגרם מדומה ומסומן ״הדמיה״. שום דבר לא נשלח לשירותים האמיתיים, ואין נתוני צפיות מומצאים.</p>}
      {err && <p className="form-msg form-msg--err" role="alert">{err}</p>}

      <Accounts dealer={dealer} accounts={accounts} onChange={(a) => { setAccounts(a); saveBiz({ channels: a }); }} />

      {cars.length === 0 ? (
        <div className="inv-empty"><h2>אין רכבים לפרסום</h2><p className="muted">רכבים שקניתם יופיעו כאן. <Link href="/dealer/inventory" className="textlink">למלאי</Link></p></div>
      ) : (
        <div className="pubc__grid">
          <nav className="pubc__cars" aria-label="רכבים">
            {cars.map((c) => {
              const ch = mk(c).channels ?? {};
              const active = CHANNELS.filter((d) => ch[d.key]?.status === "active");
              return (
                <button key={c.id} className={`pubc__car ${c.id === sel ? "on" : ""}`} aria-current={c.id === sel} onClick={() => setSel(c.id)}>
                  {c.photos[0] && <img src={c.photos[0]} alt="" width={64} height={48} loading="lazy" decoding="async" />}
                  <span><b>{carTitle(c, makeHe)}</b><small className="muted">{CAR_STATUS_HE[c.status]} · {active.length ? `פעיל ב־${active.length} ערוצים` : "לא מפורסם"}</small></span>
                </button>
              );
            })}
          </nav>
          {car && (
            <CarPublishing key={car.id} car={car} dealer={dealer} accounts={accounts} leads={leads.filter((l) => l.car_id === car.id)}
              templates={templates} onTemplates={(t) => { setTemplates(t); saveBiz({ ad_templates: t }); }}
              onSave={(p) => saveCar(car.id, p)} />
          )}
        </div>
      )}
    </div>
  );
}

function Accounts({ dealer, accounts, onChange }: { dealer: Dealer; accounts: ChannelAccounts; onChange: (a: ChannelAccounts) => void }) {
  const list = CHANNELS.filter((c) => c.mode === "connect");
  const connected = list.filter((c) => accounts[c.key]?.connected).length;
  return (
    <details className="pubc__acc">
      <summary>חשבונות מחוברים <span className="muted">({connected} מתוך {list.length})</span></summary>
      <p className="muted small">החיבור נעשה בהרשאה רשמית של כל שירות. AutoMoto לא שומרת סיסמאות, ואפשר לנתק בכל רגע.</p>
      <ul>
        {list.map((c) => {
          const a = accounts[c.key];
          return (
            <li key={c.key}>
              <div><b>{c.label}</b><small className="muted">{c.note}</small></div>
              {a?.connected ? (
                <div className="pubc__accact">
                  <span className="pill-ok">מחובר{a.simulated ? " (הדמיה)" : ""}</span>
                  <label className="check small"><input type="checkbox" checked={!!a.auto} onChange={(e) => onChange({ ...accounts, [c.key]: { ...a, auto: e.target.checked } })} /> פרסום בלי אישור נוסף</label>
                  <button className="textlink textlink--danger small" onClick={() => onChange({ ...accounts, [c.key]: { connected: false } })}>ניתוק</button>
                </div>
              ) : dealer.is_demo ? (
                <button className="btn btn--ghost btn--sm" onClick={() => onChange({ ...accounts, [c.key]: { connected: true, simulated: true, name: dealer.business_name, at: new Date().toISOString() } })}>חיבור (הדמיה)</button>
              ) : (
                <span className="muted small">חיבור רשמי עוד לא זמין. בינתיים: טקסט מוכן להעתקה.</span>
              )}
            </li>
          );
        })}
      </ul>
    </details>
  );
}

function CarPublishing({ car, dealer, accounts, leads, templates, onTemplates, onSave }: {
  car: DealerCar; dealer: Dealer; accounts: ChannelAccounts; leads: Lead[]; templates: AdTemplate[];
  onTemplates: (t: AdTemplate[]) => void; onSave: (p: Partial<DealerCar>) => Promise<void>;
}) {
  const m = mk(car);
  const facts = useMemo(() => adFacts(car, dealer), [car, dealer]);
  const [opts, setOpts] = useState<AdOptions>(m.options ?? DEFAULT_OPTIONS);
  const [drafts, setDrafts] = useState<Partial<Record<ChannelKey, Draft>>>(() => {
    const out: Partial<Record<ChannelKey, Draft>> = {};
    for (const k of Object.keys(m.channels ?? {}) as ChannelKey[]) { const c = m.channels![k]!; if (c.text) out[k] = { title: c.title ?? "", text: c.text }; }
    return out;
  });
  const [tab, setTab] = useState<"auto" | "template" | "improve">("auto");
  const [guidance, setGuidance] = useState("");
  const [own, setOwn] = useState(car.description ?? "");
  const [tplId, setTplId] = useState(templates[0]?.id ?? DEFAULT_TEMPLATE.id);
  const [tplBody, setTplBody] = useState((templates[0] ?? DEFAULT_TEMPLATE).body);
  const [gen, setGen] = useState<{ busy?: boolean; msg?: string }>({});
  const [busy, setBusy] = useState<ChannelKey | null>(null);
  const [sched, setSched] = useState<Partial<Record<ChannelKey, string>>>({});
  const [value, setValue] = useState<Value>(null);
  const [newPrice, setNewPrice] = useState("");
  const [note, setNote] = useState("");
  const [chTab, setChTab] = useState<ChannelKey>(opts.channels[0] ?? CHANNELS[0].key);
  const [allBusy, setAllBusy] = useState(false);

  useEffect(() => {
    dealerFetch("/api/dealer/flip", { car: { make: car.make, model: car.model, year: car.year, km: car.km ?? undefined, hand: car.hand ?? undefined, gearbox: car.gearbox === "manual" || car.gearbox === "automatic" ? car.gearbox : undefined } })
      .then((r) => (r.ok ? r.json() : null)).then((d) => d?.value && setValue({ estimate: d.value.estimate, low: d.value.low, high: d.value.high, comparables: d.value.comparables })).catch(() => {});
  }, [car.make, car.model, car.year, car.km, car.hand, car.gearbox]);

  const tips = marketingTips(car, { leads, value });
  const byCh = leadsByChannel(leads);
  const allTemplates = [DEFAULT_TEMPLATE, ...templates];
  const setOpt = (p: Partial<AdOptions>) => { const o = { ...opts, ...p }; setOpts(o); onSave({ marketing: { ...m, options: o } as Record<string, unknown> }); };
  const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

  async function generate() {
    setGen({ busy: true });
    const basic = (body?: string) => Object.fromEntries(opts.channels.map((k) => {
      const a = buildAd(facts, k, opts);
      return [k, { title: a.title, text: body ?? a.text, warnings: body ? unsupportedNumbers(body, facts) : [] }];
    }));
    if (tab === "template") {
      const text = fillTemplate(tplBody, facts);
      setDrafts({ ...drafts, ...basic(text) });
      return setGen({ msg: "המודעה מולאה מהתבנית לכל הערוצים שנבחרו. אפשר לערוך כל אחת." });
    }
    const res = await dealerFetch("/api/dealer/adcopy", { carId: car.id, mode: tab === "improve" ? "improve" : "generate", channels: opts.channels, style: opts.style, emphasis: opts.emphasis, text: tab === "improve" ? own : undefined, guidance: guidance || undefined });
    const d = await res.json().catch(() => ({}));
    if (res.ok && d.ads) {
      const next = { ...drafts };
      for (const a of d.ads as (Draft & { channel: ChannelKey })[]) next[a.channel] = { title: a.title, text: a.text, warnings: a.warnings };
      setDrafts(next);
      return setGen({ msg: "✦ הנוסחים נכתבו מנתוני תיק הרכב בלבד. כדאי לקרוא לפני פרסום." });
    }
    setDrafts({ ...drafts, ...(tab === "improve" && own.trim() ? basic(own.trim()) : basic()) });
    setGen({ msg: d.error ?? "נוצר נוסח בסיסי מנתוני הרכב." });
  }

  async function act(k: ChannelKey, kind: "publish" | "update" | "remove" | "manual" | "schedule" | "unschedule") {
    setBusy(k); setNote("");
    const draft = drafts[k] ?? buildAd(facts, k, opts);
    let r;
    if (kind === "remove") r = await removeChannel(car, k, dealer, accounts);
    else if (kind === "schedule" || kind === "unschedule") {
      const at = kind === "schedule" ? new Date(sched[k] ?? localInput(nextSlot())).toISOString() : null;
      const { withChannel } = await import("@/lib/marketing");
      r = { marketing: withChannel(m, k, kind === "schedule" ? { status: "scheduled", scheduledAt: at, title: draft.title, text: draft.text, price: car.target_price ?? null } : { status: "draft", scheduledAt: null },
        { action: "schedule", ok: true, msg: kind === "schedule" ? `תוזמן ל־${when(at)}${channelReach(k, dealer, accounts) === "manual" ? " (תזכורת לפרסום ידני)" : ""}` : "התזמון בוטל" }) };
    } else r = await publishChannel(car, k, dealer, accounts, draft, { update: kind === "update", manualDone: kind === "manual" });
    await onSave({ marketing: r.marketing as Record<string, unknown>, ...(r.patch ?? {}) });
    if (r.error) setNote(r.error);
    else if ("manual" in r && r.manual) setNote(`${channelDef(k).label}: אין חיבור לפרסום אוטומטי. העתיקו את הטקסט, פרסמו בעצמכם ולחצו ״פרסמתי״.`);
    setBusy(null);
  }

  async function priceEverywhere() {
    const price = n(newPrice);
    if (!price || !car.target_price || price === car.target_price) return;
    const old = car.target_price;
    const swap = (t?: string) => t?.split(old.toLocaleString("he-IL")).join(price.toLocaleString("he-IL"));
    let next: DealerCar = { ...car, target_price: price, description: swap(car.description ?? undefined) ?? car.description };
    const ch = mk(car).channels ?? {};
    const nd = { ...drafts };
    const manual: string[] = [];
    // Channels without pre-approved publishing are confirmed once for the whole update.
    const ask = (Object.keys(ch) as ChannelKey[]).filter((k) => ch[k]!.status === "active" && channelDef(k).mode === "connect" && channelReach(k, dealer, accounts) === "simulated" && !accounts[k]?.auto);
    if (ask.length && !confirm(`לעדכן את המחיר גם ב${ask.map((k) => channelDef(k).label).join(", ")}?`)) return;
    for (const k of Object.keys(ch) as ChannelKey[]) {
      const c = ch[k]!;
      nd[k] = { title: swap(nd[k]?.title ?? c.title) ?? "", text: swap(nd[k]?.text ?? c.text) ?? "" };
      if (c.status !== "active") continue;
      if (channelReach(k, dealer, accounts) === "manual") { manual.push(channelDef(k).label); continue; }
      const r = await publishChannel(next, k, dealer, accounts, nd[k]!, { update: true });
      next = { ...next, marketing: r.marketing as Record<string, unknown>, ...(r.patch ?? {}) };
    }
    setDrafts(nd);
    await onSave({ target_price: price, description: next.description, marketing: next.marketing, overrides: { ...(car.overrides ?? {}), price_cut_at: price < old ? new Date().toISOString().slice(0, 10) : (car.overrides as { price_cut_at?: string } | undefined)?.price_cut_at } });
    setNewPrice("");
    setNote(`המחיר עודכן ל־${ils(price)}.${manual.length ? ` ב${manual.join(", ")} צריך לעדכן ידנית (הטקסט המעודכן מוכן להעתקה).` : ""}`);
  }

  /** "Publish to all": one approval for every selected channel. Direct and connected channels publish now; manual ones get text ready to copy. */
  async function publishAll() {
    const keys = opts.channels.filter((k) => mk(car).channels?.[k]?.status !== "active");
    if (!keys.length) return setNote("כל הערוצים שנבחרו כבר פעילים.");
    const auto = keys.filter((k) => channelReach(k, dealer, accounts) !== "manual");
    const manual = keys.filter((k) => channelReach(k, dealer, accounts) === "manual");
    const msg = [auto.length ? `לפרסם עכשיו ב: ${auto.map((k) => channelDef(k).label).join(", ")}` : "", manual.length ? `להכין טקסט להעתקה ל: ${manual.map((k) => channelDef(k).label).join(", ")}` : ""].filter(Boolean).join("\n");
    if (!confirm(`${msg}\n\nלהמשיך?`)) return;
    setAllBusy(true); setNote("");
    const nd = { ...drafts };
    for (const k of keys) if (!nd[k]?.text) { const a = buildAd(facts, k, opts); nd[k] = { title: a.title, text: a.text }; }
    setDrafts(nd);
    let next: DealerCar = car; let patch: Partial<DealerCar> = {};
    const failed: string[] = [];
    for (const k of auto) {
      const r = await publishChannel(next, k, dealer, accounts, nd[k]!);
      next = { ...next, marketing: r.marketing as Record<string, unknown>, ...(r.patch ?? {}) }; patch = { ...patch, ...(r.patch ?? {}) };
      if (r.error) failed.push(channelDef(k).label);
    }
    if (auto.length) await onSave({ marketing: next.marketing, ...patch });
    setAllBusy(false);
    const ok = auto.filter((k) => !failed.includes(channelDef(k).label)).map((k) => channelDef(k).label);
    setNote([ok.length ? `✓ פורסם ב${ok.join(", ")}${auto.some((k) => channelReach(k, dealer, accounts) === "simulated") ? " (ערוצים מחוברים: הדמיה)" : ""}.` : "",
      failed.length ? `נכשל ב${failed.join(", ")}.` : "",
      manual.length ? `ב${manual.map((k) => channelDef(k).label).join(", ")} אין פרסום אוטומטי: הטקסט מוכן, פתחו את הלשונית, העתיקו ולחצו ״פרסמתי״.` : ""].filter(Boolean).join(" "));
    if (manual.length) setChTab(manual[0]);
  }

  async function copy(k: ChannelKey) {
    const d = drafts[k] ?? buildAd(facts, k, opts);
    await navigator.clipboard?.writeText(d.text).catch(() => {});
    setNote(`הטקסט ל${channelDef(k).label} הועתק.`);
  }

  return (
    <div className="pubc__main">
      <section className="pubc__head">
        {car.photos[0] && <img src={car.photos[0]} alt="" width={120} height={90} />}
        <div>
          <h2>{carTitle(car, makeHe)}</h2>
          <p className="muted small">{CAR_STATUS_HE[car.status]} · מחיר {car.target_price ? ils(car.target_price) : "לא נקבע"} · {leads.length} פניות
            {leads.length > 0 && <> ({CHANNELS.filter((c) => byCh[c.key]).map((c) => `${byCh[c.key]} מ${c.label}`).concat(byCh.other ? [`${byCh.other} בטלפון או אחר`] : []).join(", ")})</>}
            {leads.length > 0 && <> · <Link href={`/dealer/leads?car=${car.id}`} className="textlink">לפניות</Link></>}</p>
          <Link href={`/dealer/inventory?car=${car.id}`} className="textlink small">לתיק הרכב</Link>
        </div>
      </section>

      {/* Price */}
      <section className="pubc__sec">
        <h3>מחיר</h3>
        {value ? (
          <p className="small">רכבים דומים מבוקשים ב־<b className="num">{ils(value.low)}–{ils(value.high)}</b> ({value.comparables >= 3 ? `הערכה ${ils(value.estimate)}, לפי ${value.comparables} מודעות` : `הערכה גסה ${ils(value.estimate)}: אין מספיק מודעות דומות, החישוב מבוסס על מחירון ופחת`}). אלה מחירים מבוקשים, לא מחירי עסקה.</p>
        ) : <p className="muted small">טוען השוואה לרכבים דומים…</p>}
        <form className="pubc__price" onSubmit={(e) => { e.preventDefault(); priceEverywhere(); }}>
          <label className="field"><span>מחיר חדש בכל הערוצים (₪)</span><input inputMode="numeric" placeholder={car.target_price?.toLocaleString("he-IL")} value={newPrice} onChange={(e) => setNewPrice(n(e.target.value)?.toLocaleString("he-IL") ?? "")} /></label>
          <button className="btn btn--ghost btn--sm" disabled={!n(newPrice)}>עדכון בכל הערוצים</button>
        </form>
      </section>

      {tips.length > 0 && (
        <ul className="pubc__tips" aria-label="המלצות">
          {tips.map((t) => <li key={t.key}>💡 {t.text}</li>)}
        </ul>
      )}

      {/* Ad creation */}
      <section className="pubc__sec">
        <h3>יצירת מודעה</h3>
        <div className="seg" role="tablist">
          <button role="tab" aria-selected={tab === "auto"} className={tab === "auto" ? "on" : ""} onClick={() => setTab("auto")}>מודעה מלאה מהתיק</button>
          <button role="tab" aria-selected={tab === "template"} className={tab === "template" ? "on" : ""} onClick={() => setTab("template")}>מהתבנית שלי</button>
          <button role="tab" aria-selected={tab === "improve"} className={tab === "improve" ? "on" : ""} onClick={() => setTab("improve")}>שיפור טקסט שלי</button>
        </div>
        <div className="pubc__opts">
          <div><span className="pubc__lbl">ערוצים</span><div className="chip-set">{CHANNELS.map((c) => <button key={c.key} type="button" className={`chip ${opts.channels.includes(c.key) ? "chip--on" : ""}`} aria-pressed={opts.channels.includes(c.key)} onClick={() => setOpt({ channels: toggle(opts.channels, c.key) })}>{c.label}</button>)}</div></div>
          {tab !== "template" && (
            <>
              <div><span className="pubc__lbl">סגנון</span><div className="chip-set">{(Object.keys(STYLE_HE) as AdStyle[]).map((s) => <button key={s} type="button" className={`chip ${opts.style === s ? "chip--on" : ""}`} aria-pressed={opts.style === s} onClick={() => setOpt({ style: s })}>{STYLE_HE[s]}</button>)}</div></div>
              <div><span className="pubc__lbl">דגשים</span><div className="chip-set">{(Object.keys(EMPHASIS) as Emphasis[]).map((e) => <button key={e} type="button" className={`chip ${opts.emphasis.includes(e) ? "chip--on" : ""}`} aria-pressed={opts.emphasis.includes(e)} onClick={() => setOpt({ emphasis: toggle(opts.emphasis, e) })}>{EMPHASIS[e]}</button>)}</div></div>
            </>
          )}
        </div>
        {tab === "improve" && <label className="field"><span>הטקסט שלכם</span><textarea rows={4} value={own} onChange={(e) => setOwn(e.target.value)} placeholder="כתבו או הדביקו טקסט, ונשפר אותו לכל ערוץ" /></label>}
        {tab !== "template" && <label className="field"><span>בקשה מיוחדת (לא חובה)</span><input value={guidance} onChange={(e) => setGuidance(e.target.value)} placeholder="למשל: להדגיש שמתאים לנהג צעיר" /></label>}
        {tab === "template" && (
          <div className="pubc__tpl">
            <label className="field"><span>תבנית</span>
              <select value={tplId} onChange={(e) => { const t = allTemplates.find((x) => x.id === e.target.value)!; setTplId(t.id); setTplBody(t.body); }}>
                {allTemplates.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
            </label>
            <label className="field"><span>נוסח התבנית</span><textarea rows={6} value={tplBody} onChange={(e) => setTplBody(e.target.value)} dir="rtl" /></label>
            <p className="muted small">שדות: {TEMPLATE_FIELDS.map(([k, l]) => <code key={k} title={l}>{k}</code>)}</p>
            <div className="pubc__row">
              <button type="button" className="btn btn--ghost btn--sm" onClick={() => {
                const name = prompt("שם לתבנית", tplId === DEFAULT_TEMPLATE.id ? "התבנית שלי" : allTemplates.find((t) => t.id === tplId)?.name);
                if (!name) return;
                const exists = templates.find((t) => t.id === tplId);
                const t = exists ? templates.map((x) => (x.id === tplId ? { ...x, name, body: tplBody } : x)) : [...templates, { id: Math.random().toString(36).slice(2, 9), name, body: tplBody }];
                onTemplates(t); setTplId((exists ?? t[t.length - 1]).id);
              }}>שמירת התבנית</button>
              {templates.some((t) => t.id === tplId) && <button type="button" className="textlink textlink--danger small" onClick={() => { onTemplates(templates.filter((t) => t.id !== tplId)); setTplId(DEFAULT_TEMPLATE.id); setTplBody(DEFAULT_TEMPLATE.body); }}>מחיקת התבנית</button>}
            </div>
          </div>
        )}
        <button className="btn btn--primary" onClick={generate} disabled={gen.busy || !opts.channels.length}>{gen.busy ? "כותב…" : tab === "template" ? "מילוי התבנית" : tab === "improve" ? "✦ שיפור לכל ערוץ" : "✦ יצירת נוסחים"}</button>
        {gen.msg && <p className="muted small" role="status">{gen.msg}</p>}
        <p className="muted small">המודעות נכתבות רק מפרטים שבתיק הרכב: נתונים, מה שבוצע ברכב (משימות שסומנו כבוצעו) והתיאור שלכם. לא נוספים טענות על מצב, היסטוריה או אחריות.</p>
      </section>

      {/* Channels */}
      <section className="pubc__sec">
        <h3>ערוצים</h3>
        {note && <p className="form-msg" role="status">{note}</p>}
        <div className="pubc__all">
          <button className="btn btn--primary" onClick={publishAll} disabled={allBusy || !opts.channels.length}>{allBusy ? "משגר…" : `🚀 שגר בכולם (${opts.channels.length})`}</button>
          <span className="muted small">לפי הערוצים שנבחרו ביצירת המודעה. ערוץ בלי חיבור מקבל טקסט מוכן להעתקה.</span>
        </div>
        <div className="pubc__tabs" role="tablist" aria-label="ערוצים">
          {CHANNELS.map((c) => {
            const st = m.channels?.[c.key]?.status ?? "draft";
            return (
              <button key={c.key} role="tab" aria-selected={chTab === c.key} className={`pubc__tab ${chTab === c.key ? "on" : ""}`} onClick={() => setChTab(c.key)}>
                <i className={`pubc__dot pubc__dot--${st}`} aria-hidden />{c.label}
              </button>
            );
          })}
        </div>
        <div className="pubc__chs">
          {CHANNELS.filter((c) => c.key === chTab).map((c) => {
            const p = m.channels?.[c.key];
            const reach = channelReach(c.key, dealer, accounts);
            const d = drafts[c.key];
            const st = p?.status ?? "draft";
            const stale = st === "active" && p?.price && car.target_price && p.price !== car.target_price;
            const due = st === "scheduled" && p?.scheduledAt && new Date(p.scheduledAt) <= new Date();
            return (
              <article key={c.key} className={`pch pch--${st}`}>
                <header>
                  <b>{c.label}</b>
                  <span className={`pch__st pch__st--${st}`}>{PUB_STATUS_HE[st]}{p?.simulated && st !== "draft" ? " · הדמיה" : ""}{p?.manual && st === "active" ? " · ידני" : ""}</span>
                </header>
                <small className="muted">{reach === "direct" ? "פרסום ישיר באתר" : reach === "simulated" ? "מחובר (הדמיה)" : c.mode === "connect" ? "לא מחובר: העתקה ופרסום ידני" : "שליחה ידנית מהטלפון"}
                  {st === "active" && p?.publishedAt ? ` · מאז ${when(p.publishedAt)}` : ""}{st === "scheduled" ? ` · ${when(p?.scheduledAt)}` : ""}</small>
                {stale && <p className="pch__warn">מופיע עדיין המחיר הקודם ({ils(p!.price!)})</p>}
                {due && reach === "manual" && <p className="pch__warn">הגיע זמן הפרסום המתוזמן: העתיקו ופרסמו.</p>}
                {p?.error && st === "failed" && <p className="pch__warn">{p.error}</p>}
                <label className="field"><span>נוסח ({(d?.text ?? "").length}/{c.maxLen})</span>
                  <textarea rows={5} value={d?.text ?? ""} placeholder="צרו נוסח למעלה, או כתבו כאן" maxLength={c.maxLen} onChange={(e) => setDrafts({ ...drafts, [c.key]: { title: d?.title ?? buildAd(facts, c.key, opts).title, text: e.target.value, warnings: unsupportedNumbers(e.target.value, facts) } })} />
                </label>
                {!!d?.warnings?.length && <p className="pch__warn">מספרים שלא מופיעים בתיק הרכב: {d.warnings.join(", ")}. בדקו לפני פרסום.</p>}
                <div className="pch__act">
                  {st !== "active" && reach !== "manual" && <button className="btn btn--primary btn--sm" disabled={busy === c.key || !d?.text} onClick={() => act(c.key, "publish")}>{busy === c.key ? "…" : reach === "simulated" ? "פרסום (הדמיה)" : "פרסום עכשיו"}</button>}
                  {st === "active" && reach !== "manual" && <button className="btn btn--ghost btn--sm" disabled={busy === c.key} onClick={() => act(c.key, "update")}>עדכון המודעה</button>}
                  {reach === "manual" && <button className="btn btn--ghost btn--sm" disabled={!d?.text} onClick={() => copy(c.key)}>העתקה</button>}
                  {c.key === "whatsapp" && d?.text && <a className="btn btn--ghost btn--sm" href={`https://wa.me/?text=${encodeURIComponent(d.text)}`} target="_blank" rel="noreferrer">שליחה בוואטסאפ</a>}
                  {reach === "manual" && st !== "active" && <button className="btn btn--ghost btn--sm" disabled={!d?.text} onClick={() => act(c.key, "manual")}>פרסמתי ✓</button>}
                  {reach === "manual" && st === "active" && stale && <button className="btn btn--ghost btn--sm" onClick={() => act(c.key, "manual")}>עדכנתי את המחיר ✓</button>}
                  {st === "active" && <button className="textlink textlink--danger small" disabled={busy === c.key} onClick={() => act(c.key, "remove")}>הסרה</button>}
                  {st === "scheduled" ? <button className="textlink small" onClick={() => act(c.key, "unschedule")}>ביטול תזמון</button>
                    : st !== "active" && d?.text && (
                      <span className="pch__sched">
                        <input type="datetime-local" aria-label={`מועד פרסום ב${c.label}`} value={sched[c.key] ?? localInput(nextSlot())} onChange={(e) => setSched({ ...sched, [c.key]: e.target.value })} />
                        <button className="textlink small" onClick={() => act(c.key, "schedule")}>תזמון</button>
                      </span>
                    )}
                </div>
                {d?.text && (
                  <details className="pch__pv"><summary>תצוגה מקדימה</summary>
                    <div className={`pv pv--${c.key}`}>
                      {car.photos[0] && <img src={car.photos[0]} alt="" className={`pv__img pv__img--${c.photo.replace(":", "x")}`} />}
                      {c.key !== "whatsapp" && c.key !== "instagram" && <b>{d.title}</b>}
                      {c.key === "automoto" && car.target_price && <span className="num">{ils(car.target_price)}</span>}
                      <p>{d.text}</p>
                    </div>
                  </details>
                )}
              </article>
            );
          })}
        </div>
        <details className="pubc__times">
          <summary>מתי כדאי לפרסם?</summary>
          <ul>{POST_TIMES.map((t) => <li key={t.day}><b>{t.day}, {t.time}</b> <span className="muted">— {t.why}</span></li>)}</ul>
          <p className="muted small">המלצה כללית. כשיצטברו מספיק פניות מהמודעות שלכם, ההמלצה תתבסס עליהן.</p>
        </details>
      </section>

      <PhotoStudio car={car} onSave={onSave} />

      {(m.history?.length ?? 0) > 0 && (
        <details className="pubc__sec pubc__log">
          <summary>יומן פרסום ({m.history!.length})</summary>
          <ul>{m.history!.slice(0, 20).map((e, i) => <li key={i} className={e.ok ? "" : "bad"}><span className="muted">{when(e.at)}</span> {channelDef(e.channel).label}: {e.msg}</li>)}</ul>
        </details>
      )}
    </div>
  );
}

const CROPS = [["orig", "מקורי"], ["4:3", "4:3 (יד2, פייסבוק)"], ["1:1", "ריבוע (אינסטגרם)"], ["9:16", "סטורי"]] as const;

/** Light, contrast and crop for the listing photos. Limited ranges, so a photo is made clearer, never misleading. */
function PhotoStudio({ car, onSave }: { car: DealerCar; onSave: (p: Partial<DealerCar>) => Promise<void> }) {
  const [i, setI] = useState<number | null>(null);
  const [light, setLight] = useState(0);
  const [contrast, setContrast] = useState(0);
  const [crop, setCrop] = useState<(typeof CROPS)[number][0]>("orig");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const url = i !== null ? car.photos[i] : null;
  const editable = !!url && url.startsWith(OWN_PHOTO);
  const filter = `brightness(${1 + light / 100}) contrast(${1 + contrast / 100})`;

  async function save() {
    if (!url || i === null) return;
    setBusy(true); setMsg("");
    try {
      const img = new Image(); img.crossOrigin = "anonymous"; img.src = url;
      await img.decode();
      let sw = img.naturalWidth, sh = img.naturalHeight;
      if (crop !== "orig") { const [a, b] = crop.split(":").map(Number); const r = a / b; if (sw / sh > r) sw = Math.round(sh * r); else sh = Math.round(sw / r); }
      const c = document.createElement("canvas"); c.width = sw; c.height = sh;
      const ctx = c.getContext("2d")!; ctx.filter = filter;
      ctx.drawImage(img, (img.naturalWidth - sw) / 2, (img.naturalHeight - sh) / 2, sw, sh, 0, 0, sw, sh);
      const blob = await new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("encode"))), "image/jpeg", 0.9));
      const out = await uploadPhoto(new File([blob], "edited.jpg", { type: "image/jpeg" }));
      if (!out) throw new Error("upload");
      await onSave({ photos: car.photos.map((p, j) => (j === i ? out : p)) });
      setMsg("✓ התמונה נשמרה במקום המקורית."); setLight(0); setContrast(0); setCrop("orig");
    } catch { setMsg("לא הצלחנו לשמור את התמונה. נסו שוב."); }
    setBusy(false);
  }

  return (
    <section className="pubc__sec">
      <h3>תמונות למודעה</h3>
      {car.photos.length === 0 && <p className="muted small">אין תמונות. מוסיפים אותן בתיק הרכב.</p>}
      <div className="studio__thumbs">
        {car.photos.map((p, j) => <button key={p} className={j === i ? "on" : ""} onClick={() => { setI(j); setMsg(""); }} aria-label={`עריכת תמונה ${j + 1}`}><img src={p} alt="" width={96} height={72} loading="lazy" decoding="async" /></button>)}
      </div>
      {url && (
        <div className="studio">
          <div className={`studio__pv studio__pv--${crop.replace(":", "x")}`}><img src={url} alt="תצוגה מקדימה" style={{ filter }} /></div>
          {editable ? (
            <div className="studio__ctl">
              <label className="field"><span>תאורה {light > 0 ? `+${light}` : light}%</span><input type="range" min={-15} max={25} value={light} onChange={(e) => setLight(+e.target.value)} /></label>
              <label className="field"><span>ניגודיות {contrast > 0 ? `+${contrast}` : contrast}%</span><input type="range" min={-10} max={20} value={contrast} onChange={(e) => setContrast(+e.target.value)} /></label>
              <div className="chip-set">{CROPS.map(([k, l]) => <button key={k} type="button" className={`chip ${crop === k ? "chip--on" : ""}`} aria-pressed={crop === k} onClick={() => setCrop(k)}>{l}</button>)}</div>
              <button className="btn btn--primary btn--sm" onClick={save} disabled={busy || (light === 0 && contrast === 0 && crop === "orig")}>{busy ? "שומר…" : "שמירת התמונה"}</button>
              <button className="btn btn--ghost btn--sm" disabled title="דורש שירות עיבוד תמונה שעוד לא מחובר">הסרת רקע (בקרוב)</button>
            </div>
          ) : <p className="muted small">אפשר לערוך רק תמונות שהועלו למערכת (תמונות לדוגמה או מקישור חיצוני לא נערכות).</p>}
          <p className="muted small">העריכה מוגבלת לתאורה, ניגודיות וחיתוך: כדי שהתמונה תהיה ברורה, בלי להסתיר פגמים או לשנות את מצב הרכב.</p>
          {msg && <p className="small" role="status">{msg}</p>}
        </div>
      )}
    </section>
  );
}
