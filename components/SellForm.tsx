"use client";
import { useState } from "react";
import Link from "next/link";
import type { Listing } from "@/lib/types";
import { ils, kmFmt, makeHe } from "@/lib/i18n";

export default function SellForm() {
  const [text, setText] = useState("");
  const [url, setUrl] = useState("");
  const [source, setSource] = useState("manual");
  const [state, setState] = useState<{ kind: "idle" | "busy" | "err" | "ok"; msg?: string; listing?: Listing }>({ kind: "idle" });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setState({ kind: "busy" });
    const res = await fetch("/api/ingest", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text, url, source }) });
    const data = await res.json();
    if (!res.ok) return setState({ kind: "err", msg: data.error });
    setState({ kind: "ok", listing: data.listing, msg: data.duplicates ? "הרכב הזה כבר קיים אצלנו — דילגנו על כפילות." : "המודעה נוספה!" });
    setText(""); setUrl("");
  }

  return (
    <form onSubmit={submit} style={{ display: "grid", gap: 16, background: "#fff", border: "1px solid var(--line)", borderRadius: "var(--radius-lg)", padding: 28, boxShadow: "var(--shadow)" }}>
      <label className="field"><span>מאיפה המודעה?</span>
        <select value={source} onChange={(e) => setSource(e.target.value)}>
          <option value="manual">הרכב שלי — מודעה חדשה</option>
          <option value="whatsapp">קבוצת וואטסאפ</option>
          <option value="facebook">Facebook Marketplace</option>
          <option value="yad2">יד2</option>
        </select>
      </label>
      <label className="field"><span>תיאור הרכב</span>
        <textarea rows={6} required dir="auto" value={text} onChange={(e) => setText(e.target.value)} placeholder={'למכירה טויוטה קורולה 2020 היברידית, יד 2, 85,000 ק"מ, ראשון לציון. 92,000 ש"ח'} />
      </label>
      <label className="field"><span>קישור למודעה (לא חובה)</span>
        <input type="url" dir="ltr" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://" />
      </label>
      <button className="btn btn--primary btn--lg" disabled={state.kind === "busy"}>{state.kind === "busy" ? "מנתח את המודעה…" : "פרסום המודעה"}</button>
      {state.kind === "err" && <p className="form-msg form-msg--err" role="alert">{state.msg}</p>}
      {state.kind === "ok" && state.listing && (
        <div role="status" style={{ background: "var(--green-soft)", borderRadius: 12, padding: 16 }}>
          <strong style={{ color: "var(--green)" }}>{state.msg}</strong>
          <p style={{ margin: "6px 0 10px" }}>{makeHe(state.listing.make)} {state.listing.model} {state.listing.year} · {state.listing.price ? ils(state.listing.price) : "מחיר לא צוין"} · {state.listing.km ? kmFmt(state.listing.km) : "ק״מ לא צוין"}</p>
          <Link href={`/car/${state.listing.id}`} className="link-arrow">לצפייה במודעה ובהערכת השווי ←</Link>
        </div>
      )}
    </form>
  );
}
