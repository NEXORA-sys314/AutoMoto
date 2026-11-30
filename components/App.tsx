"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Preferences, ScoredListing } from "@/lib/types";
import ListingCard from "./ListingCard";
import Filters from "./Filters";
import Chat, { type Turn } from "./Chat";
import AddListing from "./AddListing";

type Sort = "best" | "deal" | "price" | "newest";

interface SourcesInfo { ai: boolean; demoCount: number; sources: { id: string; name: string; enabled: boolean; count: number; howItWorks: string }[] }

export default function App() {
  const [prefs, setPrefs] = useState<Preferences>({});
  const [results, setResults] = useState<ScoredListing[]>([]);
  const [total, setTotal] = useState(0);
  const [sort, setSort] = useState<Sort>("best");
  const [turns, setTurns] = useState<Turn[]>([]);
  const [busy, setBusy] = useState(false);
  const [highlight, setHighlight] = useState<Set<string>>(new Set());
  const [adding, setAdding] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [info, setInfo] = useState<SourcesInfo | null>(null);
  const reqId = useRef(0);

  const load = useCallback(async (p: Preferences) => {
    const id = ++reqId.current;
    const res = await fetch("/api/listings", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ preferences: p, limit: 60 }) });
    const data = await res.json();
    if (id === reqId.current) { setResults(data.results); setTotal(data.total); }
  }, []);

  const loadInfo = useCallback(() => fetch("/api/sources").then((r) => r.json()).then(setInfo), []);
  useEffect(() => { load(prefs); }, [prefs, load]);
  useEffect(() => { loadInfo(); }, [loadInfo]);

  async function send(text: string) {
    const next: Turn[] = [...turns, { role: "user", text }];
    setTurns(next);
    setBusy(true);
    try {
      const res = await fetch("/api/chat", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ history: next, preferences: prefs }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Chat failed");
      setTurns([...next, { role: "assistant", text: data.reply }]);
      setPrefs(data.preferences ?? prefs);
      setHighlight(new Set((data.listings as ScoredListing[]).map((s) => s.listing.id)));
    } catch (e) {
      setTurns([...next, { role: "assistant", text: `Something went wrong: ${e instanceof Error ? e.message : e}` }]);
    } finally {
      setBusy(false);
    }
  }

  const sorted = [...results].sort((a, b) => {
    const hl = Number(highlight.has(b.listing.id)) - Number(highlight.has(a.listing.id));
    if (hl) return hl;
    if (sort === "deal") return b.dealScore - a.dealScore;
    if (sort === "price") return a.listing.price - b.listing.price;
    if (sort === "newest") return b.listing.postedAt.localeCompare(a.listing.postedAt);
    return b.total - a.total;
  });

  return (
    <div className={`app ${chatOpen ? "chat-open" : ""}`}>
      <main className="main">
        <header className="top">
          <div className="brand"><span className="logo">◆</span> AutoMoto</div>
          <p className="tagline">Car deals from Yad2, Marketplace &amp; WhatsApp groups — ranked for you.</p>
          <button onClick={() => setAdding(true)}>+ Add listing</button>
        </header>

        {info && (
          <div className="banner">
            {info.demoCount > 0 && <span><strong>Demo data:</strong> {info.demoCount} sample listings until real sources are connected.</span>}
            {!info.ai && <span>AI key not set — chat uses the rule-based fallback.</span>}
          </div>
        )}

        <Filters prefs={prefs} onChange={(p) => { setPrefs(p); setHighlight(new Set()); }} />

        <div className="toolbar">
          <span className="muted">{results.length} of {total} listings match</span>
          <label>Sort
            <select value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
              <option value="best">Best for me</option><option value="deal">Biggest discount</option>
              <option value="price">Lowest price</option><option value="newest">Newest</option>
            </select>
          </label>
        </div>

        <div className="grid">
          {sorted.map((s) => (
            <ListingCard key={s.listing.id} s={s} highlighted={highlight.has(s.listing.id)}
              onAsk={(x) => { setChatOpen(true); send(`Tell me about ${x.listing.title} (id ${x.listing.id}). Is it a good deal and what should I check?`); }} />
          ))}
          {results.length === 0 && <p className="empty">Nothing matches. Loosen a filter or ask the assistant for alternatives.</p>}
        </div>
      </main>

      <aside className="side">
        <Chat turns={turns} busy={busy} onSend={send} onClose={() => setChatOpen(false)} />
      </aside>
      <button className="fab" onClick={() => setChatOpen(true)}>💬 Ask the bot</button>

      {adding && <AddListing onClose={() => setAdding(false)} onAdded={() => { load(prefs); loadInfo(); }} />}
    </div>
  );
}
