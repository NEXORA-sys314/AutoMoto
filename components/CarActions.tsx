"use client";
import { useRouter } from "next/navigation";
import { Chat, Heart } from "./Icons";
import { useFavorites } from "./useFavorites";

export default function CarActions({ id, name, url, via }: { id: string; name: string; url?: string; via?: string }) {
  const { favs, toggle } = useFavorites();
  const router = useRouter();
  // Opens the search page with the assistant docked and the question already asked.
  const ask = (text: string) => router.push(`/search?chat=1&q=${encodeURIComponent(text)}`);
  const saved = favs.has(id);
  return (
    <div style={{ display: "grid", gap: 10 }}>
      {url
        ? <a href={url} target="_blank" rel="noreferrer" className="btn btn--primary btn--lg btn--block">{via ? `למודעה ב${via === "יד2" ? "יד2" : `־${via}`} ויצירת קשר עם המוכר` : "ליצירת קשר עם המוכר"}</a>
        : <button className="btn btn--primary btn--lg btn--block" onClick={() => ask(`איך כדאי לפנות למוכר של ${name} (מזהה ${id}) ומה לבדוק לפני קנייה?`)}>ליצירת קשר עם המוכר</button>}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
        <button className="btn btn--ghost" onClick={() => toggle(id)} aria-pressed={saved}><Heart /> {saved ? "נשמר" : "שמירה"}</button>
        <button className="btn btn--ghost" onClick={() => ask(`ספר לי על ${name} (מזהה ${id}). זו עסקה טובה? כמה כדאי להציע ומה לבדוק?`)}><Chat size={18} /> שאלו את הבוט</button>
      </div>
    </div>
  );
}
