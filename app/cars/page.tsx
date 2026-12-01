import type { Metadata } from "next";
import Link from "next/link";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { groupByMake, publicPool } from "@/lib/landing";
import { slug } from "@/lib/site";
import { ils, makeHe } from "@/lib/i18n";

export const revalidate = 1800;
export const metadata: Metadata = {
  title: "רכבים יד שנייה למכירה לפי יצרן",
  description: "כל היצרנים והדגמים של רכבים יד שנייה שמוצעים עכשיו למכירה, עם מספר מודעות ומחיר ממוצע לכל דגם.",
  alternates: { canonical: "/cars" },
};

export default async function CarsIndex() {
  const groups = groupByMake(await publicPool());
  return (
    <>
      <Header solid />
      <div className="page-head"><div className="container">
        <nav className="crumbs"><Link href="/">דף הבית</Link> / רכבים לפי יצרן</nav>
        <h1>רכבים יד שנייה למכירה לפי יצרן</h1>
        <p>{groups.reduce((n, g) => n + g.count, 0).toLocaleString("he-IL")} רכבים מ־{groups.length} יצרנים, מיד2, Marketplace ומגרשים, מעודכן כל יום.</p>
      </div></div>
      <section className="section landing"><div className="container">
        <div className="makes-index">
          {groups.map((g) => (
            <div key={g.make} className="makes-index__card">
              <h2><Link href={`/cars/${slug(g.make)}`}>{makeHe(g.make)}</Link> <span>{g.count.toLocaleString("he-IL")} רכבים</span></h2>
              <ul>{g.models.slice(0, 8).map((m) => <li key={m.model}><Link href={`/cars/${slug(g.make)}/${slug(m.model)}`}>{m.model}</Link><span className="num">מ־{ils(m.min)}</span></li>)}</ul>
            </div>
          ))}
        </div>
      </div></section>
      <Footer />
    </>
  );
}
