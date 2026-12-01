import type { Metadata } from "next";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import DealerArea from "@/components/dealer/DealerArea";
import { getPool } from "@/lib/pool";
import { makeModelIndex } from "@/lib/valuation";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "מחשבון עסקה לסוחרים — כמה לשלם על רכב", robots: { index: false, follow: true } };

export default async function DealerCalculatorPage({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const { id } = await searchParams;
  const index = makeModelIndex(await getPool({ includeDemo: false }));
  return (
    <>
      <Header solid />
      <section className="section section--soft dealer-page"><div className="container"><DealerArea view="calculator" index={index} listingId={id?.slice(0, 80)} /></div></section>
      <Footer />
    </>
  );
}
