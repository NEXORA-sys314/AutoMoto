import type { Metadata } from "next";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import DealerArea from "@/components/dealer/DealerArea";
import { withPriceList } from "@/lib/priceList";
import { cachedMarketView, cachedModelIndex } from "@/lib/dealCache";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "מחשבון ושווי שוק לסוחרים — כמה לשלם על רכב", robots: { index: false, follow: true } };

export default async function DealerCalculatorPage({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const { id } = await searchParams;
  const [poolIndex, market] = await Promise.all([cachedModelIndex(), id ? undefined : cachedMarketView()]);
  const index = withPriceList(poolIndex);
  return (
    <>
      <Header solid />
      <section className="section section--soft dealer-page"><div className="container"><DealerArea view="calculator" index={index} listingId={id?.slice(0, 80)} market={market} /></div></section>
      <Footer />
    </>
  );
}
