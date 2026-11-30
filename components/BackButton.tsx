"use client";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "./Icons";

/**
 * Returns to wherever the user came from inside the site (search results with
 * their filters, homepage, chat). Opened from an outside link: go to search.
 */
export default function BackButton() {
  const router = useRouter();
  function back() {
    let internal = false;
    try { internal = !!document.referrer && new URL(document.referrer).origin === window.location.origin; } catch { /* ignore */ }
    if (internal && window.history.length > 1) router.back();
    else router.push("/search");
  }
  return (
    <button type="button" className="back-btn" onClick={back}>
      <span className="back-btn__icon" aria-hidden><ArrowLeft size={16} /></span> חזרה
    </button>
  );
}
