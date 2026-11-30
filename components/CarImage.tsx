"use client";
import { useEffect, useRef, useState } from "react";

/** Image with a graceful branded fallback if the photo fails to load. */
export default function CarImage({ src, alt, eager = false }: { src: string; alt: string; eager?: boolean }) {
  const [failed, setFailed] = useState(false);
  const ref = useRef<HTMLImageElement>(null);
  // An image that failed before hydration never fires onError - check on mount.
  useEffect(() => { const i = ref.current; if (i && i.complete && i.naturalWidth === 0) setFailed(true); }, []);
  if (failed) {
    return (
      <div role="img" aria-label={alt} style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", background: "linear-gradient(160deg,#1f3350,#101c2c)" }}>
        <svg width="40%" viewBox="0 0 120 50" fill="none" stroke="rgba(255,255,255,.35)" strokeWidth="2.5" aria-hidden>
          <path d="M8 36l8-16a6 6 0 0 1 5.4-3.4h50.8a8 8 0 0 1 6 2.7L92 30l18 3a6 6 0 0 1 5 6v3H8z" /><circle cx="30" cy="42" r="7" fill="#101c2c" /><circle cx="94" cy="42" r="7" fill="#101c2c" />
        </svg>
      </div>
    );
  }
  // eslint-disable-next-line @next/next/no-img-element
  return <img ref={ref} referrerPolicy="no-referrer" src={src} alt={alt} loading={eager ? "eager" : "lazy"} decoding="async" onError={() => setFailed(true)} />;
}
