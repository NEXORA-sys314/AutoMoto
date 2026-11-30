"use client";
import { useState } from "react";
import type { Listing } from "@/lib/types";

export default function AddListing({ onClose, onAdded }: { onClose: () => void; onAdded: (l: Listing) => void }) {
  const [text, setText] = useState("");
  const [url, setUrl] = useState("");
  const [source, setSource] = useState("facebook");
  const [status, setStatus] = useState<{ kind: "idle" | "busy" | "error" | "ok"; msg?: string }>({ kind: "idle" });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setStatus({ kind: "busy" });
    const res = await fetch("/api/ingest", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text, url, source }) });
    const data = await res.json();
    if (!res.ok) return setStatus({ kind: "error", msg: data.error });
    setStatus({ kind: "ok", msg: data.duplicates ? "Looks like we already have this car — skipped duplicate." : `Added: ${data.listing.title}` });
    if (data.added) onAdded(data.listing);
    setText(""); setUrl("");
  }

  return (
    <div className="modal" role="dialog" aria-modal="true" onClick={onClose}>
      <form className="modal__body" onClick={(e) => e.stopPropagation()} onSubmit={submit}>
        <h2>Add a listing</h2>
        <p className="muted">Paste a post from a WhatsApp group, Facebook Marketplace or Yad2. Hebrew or English — the bot pulls out make, model, year, price, km and hand.</p>
        <label>Where is it from?
          <select value={source} onChange={(e) => setSource(e.target.value)}>
            <option value="facebook">Facebook Marketplace</option>
            <option value="whatsapp">WhatsApp group</option>
            <option value="yad2">Yad2</option>
            <option value="manual">Other</option>
          </select>
        </label>
        <label>Listing text
          <textarea dir="auto" rows={6} required value={text} onChange={(e) => setText(e.target.value)} placeholder={'למכירה טויוטה קורולה 2020 היברידית, יד 2, 85,000 ק"מ, ראשון לציון. 92,000 ש"ח'} />
        </label>
        <label>Link (optional)
          <input type="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://…" />
        </label>
        {status.msg && <p className={status.kind === "error" ? "err" : "okmsg"}>{status.msg}</p>}
        <div className="row">
          <button type="button" className="ghost" onClick={onClose}>Close</button>
          <button disabled={status.kind === "busy"}>{status.kind === "busy" ? "Reading…" : "Add listing"}</button>
        </div>
      </form>
    </div>
  );
}
