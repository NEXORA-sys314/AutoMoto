import type { Metadata } from "next";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import DealerArea from "@/components/dealer/DealerArea";
import { withPriceList } from "@/lib/priceList";
import { cachedModelIndex } from "@/lib/dealCache";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "מחשבון ושווי שוק לסוחרים — כמה לשלם על רכב", robots: { index: false, follow: true } };

export default async function DealerCalculatorPage({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const { id } = await searchParams;
  // The market overview has its own page now (/dealer/market): the calculator stays on the deal.
  const poolIndex = await cachedModelIndex();
  const index = withPriceList(poolIndex);
  return (
    <>
      <Header solid />
      <section className="section section--soft dealer-page"><div className="container"><DealerArea view="calculator" index={index} listingId={id?.slice(0, 80)} /></div></section>
      <Footer />
    </>
  );
}
