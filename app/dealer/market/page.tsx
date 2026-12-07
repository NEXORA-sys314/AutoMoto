import type { Metadata } from "next";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import DealerArea from "@/components/dealer/DealerArea";
import { cachedMarket } from "@/lib/dealCache";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "סקירת שוק — אזור הסוחרים", robots: { index: false, follow: true } };

type SP = Promise<{ tab?: string; make?: string; model?: string }>;
export default async function Page({ searchParams }: { searchParams: SP }) {
  const [market, sp] = await Promise.all([cachedMarket(), searchParams]);
  const initial = { tab: sp.tab?.slice(0, 20), make: sp.make?.slice(0, 40), model: sp.model?.slice(0, 80) };
  return (
    <>
      <Header solid />
      <section className="section section--soft dealer-page"><div className="container"><DealerArea view="market" market={market} initial={initial} /></div></section>
      <Footer />
    </>
  );
}
