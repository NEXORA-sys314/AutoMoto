"use client";
import { useState } from "react";
import ChatWidget from "./ChatWidget";
import { Chat, Heart } from "./Icons";
import { useFavorites } from "./useFavorites";

export default function CarActions({ id, name, url, via }: { id: string; name: string; url?: string; via?: string }) {
  const { favs, toggle } = useFavorites();
  const [prompt, setPrompt] = useState<{ text: string; nonce: number } | null>(null);
  const saved = favs.has(id);
  return (
    <div style={{ display: "grid", gap: 10 }}>
      {url
        ? <a href={url} target="_blank" rel="noreferrer" className="btn btn--primary btn--lg btn--block">{via ? `למודעה ב${via === "יד2" ? "יד2" : "־Marketplace"} ויצירת קשר עם המוכר` : "ליצירת קשר עם המוכר"}</a>
        : <button className="btn btn--primary btn--lg btn--block" onClick={() => setPrompt({ text: `איך כדאי לפנות למוכר של ${name} (מזהה ${id}) ומה לבדוק לפני קנייה?`, nonce: Date.now() })}>ליצירת קשר עם המוכר</button>}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
        <button className="btn btn--ghost" onClick={() => toggle(id)} aria-pressed={saved}><Heart /> {saved ? "נשמר" : "שמירה"}</button>
        <button className="btn btn--ghost" onClick={() => setPrompt({ text: `ספר לי על ${name} (מזהה ${id}). זו עסקה טובה? כמה כדאי להציע ומה לבדוק?`, nonce: Date.now() })}><Chat size={18} /> שאלו את הבוט</button>
      </div>
      <ChatWidget prompt={prompt} />
    </div>
  );
}
