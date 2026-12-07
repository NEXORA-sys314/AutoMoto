import type { Metadata } from "next";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import DealerArea, { type HuntPreset } from "@/components/dealer/DealerArea";
import { cachedModelIndex } from "@/lib/dealCache";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "אזור הסוחרים — ציד עסקאות",
  description: "כלים לסוחרי רכב: רכבים יד שנייה שמוצעים מתחת למחיר השוק, ממוינים לפי רווח פוטנציאלי, ומחשבון שאומר כמה מקסימום לשלם על רכב.",
  alternates: { canonical: "/dealer" },
};

type SP = Promise<Record<string, string | undefined>>;
const SORTS = ["roi", "profit", "pct", "new", "sell"] as const;

/** Links from the market overview open the hunt with these filters (not saved to the profile). */
function preset(sp: Record<string, string | undefined>): HuntPreset | undefined {
  if (!sp.from && !sp.only && !sp.makes && !sp.models && !sp.minSell && !sp.sort) return undefined;
  const p: HuntPreset = { mine: sp.mine === "1" };
  if (sp.only === "drop") p.dropOnly = true;
  if (sp.only === "new") { p.newDays = 7; p.sort = "new"; }
  if (sp.makes) p.makes = sp.makes.split(",").map((x) => x.slice(0, 40)).slice(0, 10);
  if (sp.models) p.models = sp.models.split(",").map((x) => x.slice(0, 80)).slice(0, 10);
  const ms = Number(sp.minSell);
  if (Number.isInteger(ms) && ms > 0 && ms <= 100) p.minSell = ms;
  if (SORTS.includes(sp.sort as (typeof SORTS)[number])) p.sort = sp.sort as HuntPreset["sort"];
  return p;
}

export default async function DealerPage({ searchParams }: { searchParams: SP }) {
  const [index, sp] = await Promise.all([cachedModelIndex(), searchParams]);
  return (
    <>
      <Header solid />
      <section className="section section--soft dealer-page"><div className="container"><DealerArea view="hunt" index={index} preset={preset(sp)} /></div></section>
      <Footer />
    </>
  );
}
