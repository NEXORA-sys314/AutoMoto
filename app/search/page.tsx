import type { Metadata } from "next";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import Finder from "@/components/Finder";
import { prefsFromSearchParams } from "@/lib/query";
import { CATEGORIES } from "@/lib/categories";

export const metadata: Metadata = { title: "מציאת רכב — AutoMoto" };

export default async function SearchPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const prefs = prefsFromSearchParams(sp);
  const cat = CATEGORIES.find((c) => c.id === sp.cat);
  const sort = sp.sort === "deal" ? "deal" : "best";
  return (
    <>
      <Header solid />
      <div className="page-head">
        <div className="container">
          <div className="crumbs"><a href="/">דף הבית</a> / מציאת רכב</div>
          <h1>{cat ? cat.title : "מציאת רכב"}</h1>
          <p>כל רכב מדורג לפי ההתאמה אליכם ולפי הפער משווי השוק.</p>
        </div>
      </div>
      <Finder initialPrefs={prefs} initialSort={sort} />
      <Footer />
    </>
  );
}
