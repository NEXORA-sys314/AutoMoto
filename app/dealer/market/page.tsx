import type { Metadata } from "next";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import DealerArea from "@/components/dealer/DealerArea";
import { cachedMarketView } from "@/lib/dealCache";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "סקירת שוק — אזור הסוחרים", robots: { index: false, follow: true } };

export default async function Page() {
  const market = await cachedMarketView();
  return (
    <>
      <Header solid />
      <section className="section section--soft dealer-page"><div className="container"><DealerArea view="market" market={market} /></div></section>
      <Footer />
    </>
  );
}
