import type { Metadata } from "next";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import DealerArea from "@/components/dealer/DealerArea";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "בדיקת רכב ותיקונים — אזור הסוחרים", robots: { index: false, follow: true } };

export default async function Page({ searchParams }: { searchParams: Promise<{ car?: string }> }) {
  const { car } = await searchParams;
  return (
    <>
      <Header solid />
      <section className="section section--soft dealer-page"><div className="container"><DealerArea view="inspect" carId={car?.slice(0, 60)} /></div></section>
      <Footer />
    </>
  );
}
