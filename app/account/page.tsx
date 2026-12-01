import type { Metadata } from "next";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import AccountView from "@/components/AccountView";

export const metadata: Metadata = { title: "החשבון שלי", robots: { index: false, follow: false } };

export default function AccountPage() {
  return (
    <>
      <Header solid />
      <section className="section section--soft auth-page"><div className="container"><AccountView /></div></section>
      <Footer />
    </>
  );
}
