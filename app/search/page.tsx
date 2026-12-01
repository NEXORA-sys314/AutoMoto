import type { Metadata } from "next";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import Finder from "@/components/Finder";
import { prefsFromSearchParams } from "@/lib/query";
import { CATEGORIES } from "@/lib/categories";

export const metadata: Metadata = {
  title: "חיפוש רכב יד שנייה",
  description: "חיפוש רכבים יד שנייה לפי יצרן, דגם, מחיר, שנתון וקילומטראז׳. כל רכב מדורג לפי ההתאמה אליכם ולפי הפער משווי השוק.",
  alternates: { canonical: "/search" },
};

export default async function SearchPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const prefs = prefsFromSearchParams(sp);
  const cat = CATEGORIES.find((c) => c.id === sp.cat);
  const sort = sp.sort === "deal" ? "deal" : "best";
  const q = (Array.isArray(sp.q) ? sp.q[0] : sp.q)?.slice(0, 500) || undefined;
  const chat = sp.chat === "1" || !!q;
  return (
    <>
      <Header solid />
      <div className={`page-head ${chat ? "page-head--compact" : ""}`}>
        <div className="container">
          <div className="crumbs"><a href="/">דף הבית</a> / מציאת רכב</div>
          <h1>{cat ? cat.title : "מציאת רכב"}</h1>
          <p>כל רכב מדורג לפי ההתאמה אליכם ולפי הפער משווי השוק.</p>
        </div>
      </div>
      <Finder initialPrefs={prefs} initialSort={sort} initialChat={chat} q={q} />
      <Footer />
    </>
  );
}
