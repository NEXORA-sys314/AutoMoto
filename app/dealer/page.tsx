import type { Metadata } from "next";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import DealerArea from "@/components/dealer/DealerArea";
import { getPool } from "@/lib/pool";
import { makeModelIndex } from "@/lib/valuation";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "אזור הסוחרים — ציד עסקאות",
  description: "כלים לסוחרי רכב: רכבים יד שנייה שמוצעים מתחת למחיר השוק, ממוינים לפי רווח פוטנציאלי, ומחשבון שאומר כמה מקסימום לשלם על רכב.",
  alternates: { canonical: "/dealer" },
};

export default async function DealerPage() {
  const pool = await getPool({ includeDemo: false });
  const index = makeModelIndex(pool);
  return (
    <>
      <Header solid />
      <section className="section section--soft dealer-page"><div className="container"><DealerArea view="hunt" index={index} /></div></section>
      <Footer />
    </>
  );
}
