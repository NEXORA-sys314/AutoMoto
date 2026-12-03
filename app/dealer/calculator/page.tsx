import type { Metadata } from "next";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import DealerArea from "@/components/dealer/DealerArea";
import { getPool } from "@/lib/pool";
import { makeModelIndex } from "@/lib/valuation";
import { computeInsights } from "@/lib/insights";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "מחשבון ושווי שוק לסוחרים — כמה לשלם על רכב", robots: { index: false, follow: true } };

export default async function DealerCalculatorPage({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const { id } = await searchParams;
  const pool = await getPool({ includeDemo: false });
  const index = makeModelIndex(pool);
  const ins = id ? null : computeInsights(pool);
  const market = ins ? { chart: ins.chart, bestMakes: ins.bestMakes, total: ins.totalListings } : undefined;
  return (
    <>
      <Header solid />
      <section className="section section--soft dealer-page"><div className="container"><DealerArea view="calculator" index={index} listingId={id?.slice(0, 80)} market={market} /></div></section>
      <Footer />
    </>
  );
}
