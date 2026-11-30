"use client";
import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { linkDevice, usePersonal, type SyncState } from "./usePersonal";

const LABEL: Record<SyncState, string> = {
  off: "כבוי. יופעל אוטומטית בייבוא הראשון",
  syncing: "מסנכרן…",
  synced: "מסונכרן",
  error: "שגיאת סנכרון, ננסה שוב בשינוי הבא",
  unavailable: "הסנכרון לא מוגדר בשרת",
};

export default function SyncPanel() {
  const { code, sync, items, disconnect } = usePersonal();
  const [qr, setQr] = useState("");
  const [copied, setCopied] = useState(false);
  const [linkMsg, setLinkMsg] = useState("");
  const link = code ? `${typeof window !== "undefined" ? window.location.origin : ""}/import?sync=${code}` : "";

  // Arriving from a link / QR code on another device.
  useEffect(() => {
    const url = new URL(window.location.href);
    const incoming = url.searchParams.get("sync");
    if (!incoming) return;
    url.searchParams.delete("sync");
    window.history.replaceState(null, "", url.pathname + url.search); // keep the code out of the address bar
    linkDevice(incoming).then((ok) => setLinkMsg(ok ? "המכשיר חובר! הרכבים שייבאת במכשירים האחרים מופיעים כאן." : "קישור הסנכרון לא תקין."));
  }, []);

  useEffect(() => {
    if (!link) { setQr(""); return; }
    QRCode.toString(link, { type: "svg", margin: 1, width: 168, color: { dark: "#101c2c", light: "#ffffff" } }).then(setQr).catch(() => setQr(""));
  }, [link]);

  async function copy() {
    try { await navigator.clipboard.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* ignore */ }
  }

  return (
    <section className="sync-panel" aria-labelledby="sync-h">
      <div className="sync-panel__text">
        <h2 id="sync-h">סנכרון בין המכשירים שלך</h2>
        <p>הרכבים שייבאת נשמרים בענן ומופיעים בכל מכשיר שחיברת: מחשב, טלפון וטאבלט.</p>
        <div className={`sync-status sync-status--${sync}`}><i aria-hidden /> {LABEL[sync]}{sync === "synced" && ` · ${items.length} רכבים`}</div>
        {linkMsg && <p className="sync-msg" role="status">{linkMsg}</p>}
        {code && (
          <>
            <p className="sync-howto">לחיבור מכשיר נוסף: סרקו את הקוד במצלמת הטלפון, או פתחו בו את הקישור.</p>
            <div className="sync-actions">
              <button className="btn btn--dark btn--sm" onClick={copy}>{copied ? "הקישור הועתק ✓" : "העתקת קישור החיבור"}</button>
              {typeof navigator !== "undefined" && "share" in navigator && (
                <button className="btn btn--ghost btn--sm" onClick={() => navigator.share({ title: "AutoMoto: חיבור מכשיר", url: link }).catch(() => {})}>שיתוף</button>
              )}
              <button className="textlink" onClick={() => { if (confirm("לנתק את המכשיר הזה מהסנכרון? הרכבים יישארו במכשיר.")) disconnect(); }}>ניתוק המכשיר</button>
            </div>
            <p className="fine">שמרו את הקישור לעצמכם: כל מי שמחזיק בו רואה את הרשימה.</p>
          </>
        )}
      </div>
      {qr && <div className="sync-qr" aria-label="קוד QR לחיבור מכשיר נוסף" dangerouslySetInnerHTML={{ __html: qr }} />}
    </section>
  );
}
