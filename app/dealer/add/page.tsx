import type { Metadata } from "next";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import DealerArea from "@/components/dealer/DealerArea";
import { withPriceList } from "@/lib/priceList";
import { cachedModelIndex } from "@/lib/dealCache";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "הוספת עסקה ידנית — אזור הסוחרים", robots: { index: false, follow: true } };

export default async function Page() {
  const index = withPriceList(await cachedModelIndex());
  return (
    <>
      <Header solid />
      <section className="section section--soft dealer-page"><div className="container"><DealerArea view="add" index={index} /></div></section>
      <Footer />
    </>
  );
}
