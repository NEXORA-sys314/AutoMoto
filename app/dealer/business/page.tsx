import type { Metadata } from "next";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import DealerArea from "@/components/dealer/DealerArea";

export const metadata: Metadata = { title: "העסק שלי — אזור הסוחרים", robots: { index: false, follow: true } };

export default function Page() {
  return (
    <>
      <Header solid />
      <section className="section section--soft dealer-page"><div className="container"><DealerArea view="business" /></div></section>
      <Footer />
    </>
  );
}
