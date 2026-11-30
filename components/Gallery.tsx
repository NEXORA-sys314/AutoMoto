"use client";
import { useEffect, useRef, useState } from "react";
import CarImage from "./CarImage";

/** Main photo with thumbnails, arrow buttons, keyboard arrows and swipe on touch screens. */
export default function Gallery({ images, alt, illustrative }: { images: string[]; alt: string; illustrative?: boolean }) {
  const [i, setI] = useState(0);
  const touchX = useRef<number | null>(null);
  const n = images.length;
  const go = (d: number) => setI((x) => (x + d + n) % n);
  useEffect(() => {
    if (n < 2) return;
    // RTL: the right arrow goes back, the left arrow goes forward.
    const onKey = (e: KeyboardEvent) => { if (e.key === "ArrowLeft") go(1); if (e.key === "ArrowRight") go(-1); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [n]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="gallery">
      <div
        className="detail__media"
        onTouchStart={(e) => { touchX.current = e.touches[0].clientX; }}
        onTouchEnd={(e) => {
          if (touchX.current === null || n < 2) return;
          const dx = e.changedTouches[0].clientX - touchX.current;
          if (Math.abs(dx) > 40) go(dx > 0 ? 1 : -1); // RTL: swiping right shows the next photo
          touchX.current = null;
        }}
      >
        <CarImage key={images[i]} src={images[i]} alt={`${alt}${n > 1 ? ` (תמונה ${i + 1} מתוך ${n})` : ""}`} eager />
        {illustrative && <span className="photo-note">תמונה להמחשה</span>}
        {n > 1 && (
          <>
            <button type="button" className="gallery__nav gallery__nav--prev" onClick={() => go(-1)} aria-label="התמונה הקודמת">›</button>
            <button type="button" className="gallery__nav gallery__nav--next" onClick={() => go(1)} aria-label="התמונה הבאה">‹</button>
            <span className="gallery__count num">{i + 1} / {n}</span>
          </>
        )}
      </div>
      {n > 1 && (
        <div className="gallery__thumbs" role="list">
          {images.map((src, k) => (
            <button key={src} type="button" role="listitem" className={`gallery__thumb ${k === i ? "on" : ""}`} onClick={() => setI(k)} aria-label={`תמונה ${k + 1}`} aria-current={k === i}>
              <CarImage src={src} alt="" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
