import type { Metadata } from "next";
import "./v2.css";

export const metadata: Metadata = { title: "AutoMoto V2 — הדמיית עיצוב", robots: { index: false, follow: false } };

/** V2 design preview: its own design system, no shared header/footer with the current site. */
export default function V2Layout({ children }: { children: React.ReactNode }) {
  return <div className="v2">{children}</div>;
}
