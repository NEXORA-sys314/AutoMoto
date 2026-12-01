"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { BodyType, Fuel, Preferences, ScoredListing } from "@/lib/types";
import { CATALOG } from "@/lib/data/catalog";
import { BODY_HE, FUEL_HE, makeHe } from "@/lib/i18n";
import DealCard from "./DealCard";
import ChatView from "./chat/ChatView";
import { useChat, type ChatResult } from "./chat/useChat";
import { describePrefsHe } from "./prefsText";
import { Chat, Logo, Sliders, X } from "./Icons";
import { readPersonal } from "./usePersonal";
import { readShowDemo, useShowDemo } from "./useShowDemo";

type Sort = "best" | "deal" | "price" | "newest";

const VIEW_KEY = "automoto:finder-view";
interface SavedView { url: string; prefs: Preferences; sort: Sort; scrollY: number }
/** The saved view, only if it belongs to the search URL we're on now. */
function restored(): SavedView | null {
  if (typeof window === "undefined") return null;
  try {
    const v = JSON.parse(sessionStorage.getItem(VIEW_KEY) ?? "null") as SavedView | null;
    return v && v.url === window.location.search ? v : null;
  } catch { return null; }
}
const FUELS: Fuel[] = ["hybrid", "electric", "plugin_hybrid", "petrol", "diesel"];
const BODIES: BodyType[] = ["hatchback", "sedan", "crossover", "suv", "wagon", "minivan"];
const num = (v: string) => { const n = parseInt(v.replace(/[^\d]/g, ""), 10); return Number.isFinite(n) && n > 0 ? n : undefined; };

/** A looser version of the search, for "you might also like". */
function relaxPrefs(p: Preferences): Preferences | null {
  const r: Preferences = { ...p, minPrice: undefined };
  if (p.models?.length) r.models = undefined; else if (p.makes?.length) r.makes = undefined;
  if (p.maxPrice) r.maxPrice = Math.round((p.maxPrice * 1.15) / 1000) * 1000;
  if (p.minYear) r.minYear = p.minYear - 1;
  if (p.maxKm) r.maxKm = Math.round(p.maxKm * 1.2);
  if (p.bodyTypes?.length && !p.models?.length && !p.makes?.length) r.bodyTypes = undefined;
  return JSON.stringify(r) === JSON.stringify(p) || !Object.values(r).some((v) => v !== undefined) ? null : r;
}

function SkeletonCard() {
  return (
    <div className="deal-card" aria-hidden>
      <div className="deal-card__media skeleton" style={{ borderRadius: 0 }} />
      <div className="deal-card__body">
        <div className="skeleton" style={{ height: 20, width: "60%" }} />
        <div className="skeleton" style={{ height: 14, width: "40%" }} />
        <div className="skeleton" style={{ height: 28, width: "50%", marginTop: 12 }} />
      </div>
    </div>
  );
}

export default function Finder({ initialPrefs, initialSort = "best", initialChat = false, q }: { initialPrefs: Preferences; initialSort?: Sort; initialChat?: boolean; q?: string }) {
  const [prefs, setPrefs] = useState<Preferences>(initialPrefs);
  const [chatOpen, setChatOpen] = useState(initialChat || !!q);
  const [mobileList, setMobileList] = useState(false);
  const [results, setResults] = useState<ScoredListing[] | null>(null);
  const [total, setTotal] = useState(0);
  const [sort, setSort] = useState<Sort>(initialSort);
  const pendingScroll = useRef<number | null>(null);
  const [ready, setReady] = useState(false);

  // Coming back to the same search: restore its filters, sort and scroll position.
  useEffect(() => {
    const v = restored();
    if (v) { setPrefs(v.prefs); setSort(v.sort); pendingScroll.current = v.scrollY; }
    setReady(true);
  }, []);

  // Save the view (filters, sort, scroll) so "back" from a car page lands exactly here.
  // Navigation scrolls the page to the top before this view unmounts, so the
  // position is frozen the moment the user clicks into a car.
  const frozen = useRef(false);
  const saveView = useCallback(() => {
    try { sessionStorage.setItem(VIEW_KEY, JSON.stringify({ url: window.location.search, prefs, sort, scrollY: window.scrollY })); } catch { /* ignore */ }
  }, [prefs, sort]);
  useEffect(() => {
    if (!ready) return;
    frozen.current = false;
    saveView();
    const onScroll = () => { if (!frozen.current) saveView(); };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [ready, saveView]);
  const freezeView = () => { saveView(); frozen.current = true; };
  const [highlight, setHighlight] = useState<Set<string>>(new Set());
  const [filtersOpen, setFiltersOpen] = useState(false);
  const reqId = useRef(0);

  const load = useCallback(async (p: Preferences) => {
    const id = ++reqId.current;
    setResults(null);
    const res = await fetch("/api/listings", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ preferences: p, limit: 60, personal: readPersonal(), includeDemo: readShowDemo() }) });
    const data = await res.json();
    if (id === reqId.current) {
      setResults(data.results); setTotal(data.total);
      if (pendingScroll.current !== null) {
        const y = pendingScroll.current; pendingScroll.current = null;
        // The router may apply its own scroll after ours: retry briefly until it holds.
        let tries = 0;
        const tick = () => {
          window.scrollTo(0, y);
          if (Math.abs(window.scrollY - y) > 4 && tries++ < 25) setTimeout(tick, 40);
          else if (tries < 25) setTimeout(() => { if (Math.abs(window.scrollY - y) > 4) window.scrollTo(0, y); }, 250);
        };
        requestAnimationFrame(tick);
      }
    }
  }, []);
  const [showDemo, setShowDemo] = useShowDemo();
  useEffect(() => { if (ready) load(prefs); }, [prefs, load, showDemo, ready]);

  const set = (patch: Partial<Preferences>) => { setPrefs({ ...prefs, ...patch }); setHighlight(new Set()); };
  const toggle = <T extends string>(arr: T[] | undefined, v: T) => { const s = new Set(arr ?? []); s.has(v) ? s.delete(v) : s.add(v); return s.size ? [...s] : undefined; };
  const makes = useMemo(() => [...new Set(CATALOG.map((c) => c.make))], []);
  const make = prefs.makes?.length === 1 ? prefs.makes[0] : "";
  const models = CATALOG.filter((c) => c.make === make).map((c) => c.model);

  const onChat = useCallback((r: ChatResult) => {
    // The assistant's understanding of the request filters the list automatically.
    setPrefs(r.preferences);
    setHighlight(new Set(r.listings.map((s) => s.listing.id)));
    // New recommendations are pinned at the top of the list: bring them into view.
    if (window.scrollY > 200 && window.innerWidth > 960) window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);
  const chat = useChat(initialPrefs, onChat);
  // Keep the assistant aware of filters changed by hand.
  useEffect(() => { chat.setPrefs(prefs); }, [prefs]); // eslint-disable-line react-hooks/exhaustive-deps
  // Recommendations survive a trip to a car page and back.
  useEffect(() => { if (chatOpen && chat.latest.length && !highlight.size) setHighlight(new Set(chat.latest.map((s) => s.listing.id))); }, [chat.latest]); // eslint-disable-line react-hooks/exhaustive-deps

  // A question from the hero / car page arrives as ?q=: send it once, then drop it from the URL.
  const sentQ = useRef(false);
  useEffect(() => {
    if (!q || sentQ.current) return;
    sentQ.current = true;
    chat.send(q);
    const u = new URL(window.location.href); u.searchParams.delete("q"); u.searchParams.set("chat", "1");
    window.history.replaceState(window.history.state, "", u);
  }, [q]); // eslint-disable-line react-hooks/exhaustive-deps

  const openChat = useCallback((open: boolean) => {
    setChatOpen(open); setMobileList(false);
    const u = new URL(window.location.href);
    if (open) u.searchParams.set("chat", "1"); else u.searchParams.delete("chat");
    window.history.replaceState(window.history.state, "", u);
  }, []);
  useEffect(() => {
    if (!chatOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") openChat(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [chatOpen, openChat]);
  const newChat = () => { chat.reset(); setHighlight(new Set()); setPrefs({}); };

  // Recommended cars first (even ones outside the current filters), then the rest.
  const recs = chatOpen ? chat.latest.filter((s) => highlight.has(s.listing.id)) : [];
  const recIds = new Set(recs.map((s) => s.listing.id));

  // "You might also like": a looser search around what the buyer asked for.
  const [related, setRelated] = useState<ScoredListing[]>([]);
  const assisted = chatOpen && highlight.size > 0;
  useEffect(() => {
    setRelated([]);
    const r = assisted && results ? relaxPrefs(prefs) : null;
    if (!r) return;
    let alive = true;
    fetch("/api/listings", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ preferences: r, limit: 30, personal: readPersonal(), includeDemo: readShowDemo() }) })
      .then((res) => res.json())
      .then((d) => {
        if (!alive) return;
        const seen = new Set([...(results ?? []).map((s) => s.listing.id), ...highlight]);
        setRelated((d.results as ScoredListing[]).filter((s) => !seen.has(s.listing.id)).slice(0, 6));
      })
      .catch(() => {});
    return () => { alive = false; };
  }, [assisted, results]); // eslint-disable-line react-hooks/exhaustive-deps

  const sorted = (results ?? []).filter((s) => !recIds.has(s.listing.id)).sort((a, b) => {
    const hl = Number(highlight.has(b.listing.id)) - Number(highlight.has(a.listing.id));
    if (hl) return hl;
    if (sort === "deal") return b.dealScore - a.dealScore;
    if (sort === "price") return a.listing.price - b.listing.price;
    if (sort === "newest") return b.listing.postedAt.localeCompare(a.listing.postedAt);
    return b.total - a.total;
  });

  const summary = describePrefsHe(prefs);
  const shownCount = (results?.length ?? 0) + recs.length;
  const filtersCard = (
      <aside className={`filters-card ${filtersOpen ? "open" : ""} ${chatOpen ? "filters-card--inline" : ""}`} aria-label="סינון">
        <h3>סינון <button className="textlink" onClick={() => { setPrefs({}); setHighlight(new Set()); }}>ניקוי הכול</button></h3>
        <label className="field"><span>יצרן</span>
          <select value={make} onChange={(e) => set({ makes: e.target.value ? [e.target.value] : undefined, models: undefined })}>
            <option value="">{prefs.makes && prefs.makes.length > 1 ? `${prefs.makes.length} יצרנים` : "כל היצרנים"}</option>
            {makes.map((m) => <option key={m} value={m}>{makeHe(m)}</option>)}
          </select>
        </label>
        {make && (
          <label className="field"><span>דגם</span>
            <select value={prefs.models?.[0] ?? ""} onChange={(e) => set({ models: e.target.value ? [e.target.value] : undefined })}>
              <option value="">כל הדגמים</option>{models.map((m) => <option key={m} value={m}>{m}</option>)}
            </select>
          </label>
        )}
        <div className="field-pair">
          <label className="field"><span>מחיר מ־</span><input inputMode="numeric" placeholder="₪" value={prefs.minPrice ?? ""} onChange={(e) => set({ minPrice: num(e.target.value) })} /></label>
          <label className="field"><span>עד</span><input inputMode="numeric" placeholder="₪" value={prefs.maxPrice ?? ""} onChange={(e) => set({ maxPrice: num(e.target.value) })} /></label>
        </div>
        <div className="field-pair">
          <label className="field"><span>משנת</span><input inputMode="numeric" placeholder="2018" value={prefs.minYear ?? ""} onChange={(e) => set({ minYear: num(e.target.value) })} /></label>
          <label className="field"><span>עד ק״מ</span><input inputMode="numeric" placeholder="100,000" value={prefs.maxKm ?? ""} onChange={(e) => set({ maxKm: num(e.target.value) })} /></label>
        </div>
        <label className="field"><span>תיבת הילוכים</span>
          <select value={prefs.gearbox ?? ""} onChange={(e) => set({ gearbox: (e.target.value || undefined) as Preferences["gearbox"] })}>
            <option value="">הכול</option><option value="automatic">אוטומטי</option><option value="manual">ידני</option>
          </select>
        </label>
        <div className="field"><span>הנעה</span>
          <div className="chip-set">{FUELS.map((f) => <button key={f} type="button" className={`chip ${prefs.fuel?.includes(f) ? "on" : ""}`} aria-pressed={!!prefs.fuel?.includes(f)} onClick={() => set({ fuel: toggle(prefs.fuel, f) })}>{FUEL_HE[f]}</button>)}</div>
        </div>
        <div className="field"><span>סוג רכב</span>
          <div className="chip-set">{BODIES.map((b) => <button key={b} type="button" className={`chip ${prefs.bodyTypes?.includes(b) ? "on" : ""}`} aria-pressed={!!prefs.bodyTypes?.includes(b)} onClick={() => set({ bodyTypes: toggle(prefs.bodyTypes, b) })}>{BODY_HE[b]}</button>)}</div>
        </div>
        <label className="field"><span>מקסימום ידיים</span>
          <select value={prefs.maxHand ?? ""} onChange={(e) => set({ maxHand: num(e.target.value) })}>
            <option value="">ללא הגבלה</option>{[1, 2, 3].map((h) => <option key={h} value={h}>עד יד {h}</option>)}
          </select>
        </label>
      </aside>
  );

  return (
    <div className={`container finder ${chatOpen ? "finder--chat" : ""} ${mobileList ? "finder--list" : ""}`}>
      {!chatOpen && filtersCard}

      <section className="finder__results" onClickCapture={(e) => { if ((e.target as HTMLElement).closest("a")) freezeView(); }}>
        {chatOpen ? (
          <div className="results-bar results-bar--compact">
            <div className="results-bar__title">
              <h2>{results ? (assisted ? `${shownCount} רכבים מתאימים לבקשה שלך` : `${results.length} רכבים`) : "מחפש…"}</h2>
              {summary && <p className="results-bar__summary">{summary} · <button className="textlink" onClick={() => { setPrefs({}); setHighlight(new Set()); }}>ניקוי</button></p>}
            </div>
            <div className="results-bar__tools">
              <button className={`btn btn--ghost btn--sm ${filtersOpen ? "is-on" : ""}`} onClick={() => setFiltersOpen(!filtersOpen)} aria-expanded={filtersOpen}><Sliders /> סינון</button>
              <label className="field"><span className="sr-only">מיון</span>
                <select value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
                  <option value="best">הכי מתאים לי</option><option value="deal">הנחה הכי גדולה</option>
                  <option value="price">מחיר: מהנמוך לגבוה</option><option value="newest">הכי חדשים</option>
                </select>
              </label>
            </div>
          </div>
        ) : (
          <div className="results-bar">
            <div>
              <h2>{results ? `${results.length} רכבים נמצאו` : "מחפש…"}</h2>
              <p className="muted" style={{ margin: 0, color: "var(--ink-3)", fontSize: 14 }}>מתוך {total} מודעות · <a href="/sell#import" style={{ color: "var(--orange-ink)", fontWeight: 600 }}>ייבוא מודעות מכל אתר</a></p>
            </div>
            <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
              <label className="demo-toggle"><input type="checkbox" checked={showDemo} onChange={(e) => setShowDemo(e.target.checked)} /> כולל רכבי דמו</label>
              <button className="btn btn--ghost btn--sm filters-toggle" onClick={() => setFiltersOpen(!filtersOpen)}><Sliders /> סינון</button>
              <label className="field"><span className="sr-only">מיון</span>
                <select value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
                  <option value="best">הכי מתאים לי</option><option value="deal">הנחה הכי גדולה</option>
                  <option value="price">מחיר: מהנמוך לגבוה</option><option value="newest">הכי חדשים</option>
                </select>
              </label>
            </div>
          </div>
        )}
        {chatOpen && filtersOpen && filtersCard}
        {recs.length > 0 && <div className="notice">✨ הרכבים המסומנים בכתום הם ההמלצות של העוזר החכם עבורך.</div>}
        <div className="results-grid">
          {results === null && Array.from({ length: 6 }, (_, i) => <SkeletonCard key={i} />)}
          {recs.map((s, i) => <DealCard key={s.listing.id} s={s} highlighted delay={i * 90} />)}
          {sorted.map((s) => <DealCard key={s.listing.id} s={s} highlighted={highlight.has(s.listing.id)} />)}
        </div>
        {results?.length === 0 && recs.length === 0 && (
          <div className="empty-state">
            <h3>לא מצאנו רכב שעונה על כל הדרישות</h3>
            {showDemo
              ? <p>נסו להרחיב את טווח המחיר או השנתון, או ספרו לעוזר החכם מה חשוב לכם.</p>
              : <p>מוצגים רק רכבים אמיתיים שייבאתם. <a href="/sell#import" style={{ color: "var(--orange-ink)", fontWeight: 600 }}>ייבאו מודעות</a> מיד2, Marketplace או וואטסאפ, או הפעילו את רכבי הדמו.</p>}
          </div>
        )}
        {related.length > 0 && (
          <div className="related">
            <h3>אולי יעניין אותך גם</h3>
            <p>רכבים קרובים למה שחיפשת: דגמים דומים, קצת מעל התקציב או שנה אחת אחורה.</p>
            <div className="results-grid">{related.map((s) => <DealCard key={s.listing.id} s={s} />)}</div>
          </div>
        )}
      </section>

      {chatOpen && (
        <aside className="chat-dock" aria-label="העוזר החכם">
          <header className="chat-panel__head chat-dock__head">
            <span className="chat-panel__avatar"><Logo /></span>
            <div><strong>העוזר החכם</strong><span><i className="online" /> מסנן את הרכבים בשבילך</span></div>
            <div className="chat-dock__actions">
              {chat.turns.length > 0 && <button className="chat-close chat-close--dark" onClick={newChat} disabled={chat.busy}>שיחה חדשה</button>}
              <button className="chat-close chat-close--dark" onClick={() => openChat(false)} aria-label="סגירת העוזר"><X size={16} /><span className="chat-dock__close-label">סגירה</span></button>
            </div>
          </header>
          <ChatView turns={chat.turns} busy={chat.busy} onSend={chat.send}
            intro={<p><strong>היי! ספרו לי מה אתם מחפשים</strong> ואסנן בשבילכם את הרכבים מימין. ההמלצות שלי יקפצו לראש הרשימה, מסומנות בכתום.</p>} />
          {results !== null && shownCount > 0 && (
            <button className="btn btn--primary chat-dock__show" onClick={() => { setMobileList(true); window.scrollTo(0, 0); }}>הצג {shownCount} רכבים מתאימים</button>
          )}
        </aside>
      )}
      {(!chatOpen || mobileList) && (
        <button className={`chat-fab ${chatOpen ? "chat-fab--return" : ""}`} onClick={() => (chatOpen ? setMobileList(false) : openChat(true))}>
          <span className="dot" /> <Chat /> {chatOpen ? "חזרה לעוזר" : "שאלו את העוזר החכם"}
        </button>
      )}
    </div>
  );
}
