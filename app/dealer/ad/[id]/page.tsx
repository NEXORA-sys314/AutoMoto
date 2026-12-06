import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import Gallery from "@/components/Gallery";
import BackButton from "@/components/BackButton";
import { cachedDeals } from "@/lib/dealCache";
import { commonsPage, showcasePhotos } from "@/lib/showcase";
import { FUEL_HE, GEARBOX_HE, ils, kmFmt, makeHe } from "@/lib/i18n";
import type { Fuel, Gearbox } from "@/lib/types";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "מודעה לדוגמה", robots: { index: false, follow: false } };

type P = { params: Promise<{ id: string }> };

const NAMES = ["דני", "מיכל", "יוסי", "רונית", "אלון", "שרית", "גיל", "אורית", "עמית", "נועה", "איתי", "ליאת"];
const LINES = [
  "רכב שמור, טיפולים במוסך מורשה, ללא תאונות.",
  "נהגת אחת, נסיעות עירוניות בעיקר. מזגן קר, צמיגים טובים.",
  "טסט לשנה, בלמים הוחלפו לאחרונה. מוכר עקב קניית רכב משפחתי.",
  "רכב חסכוני ואמין, פנים נקי. אפשרות לבדיקה בכל מכון.",
  "מטופל לפי ספר, ללא תקלות. מחיר גמיש לרציניים בלבד.",
];
const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

/** A made-up ad for a demo sample listing, so "to the ad" works in a customer demo like it does for real listings. */
export default async function SampleAdPage({ params }: P) {
  const { id } = await params;
  const d = (await cachedDeals()).samples.find((x) => x.id === id);
  if (!d) notFound();
  const h = hash(d.id);
  const name = `${makeHe(d.make)} ${d.model} ${d.year}`;
  const seller = d.sellerType === "dealer" ? `מגרש ${["השרון", "הצפון", "המרכז", "הדרום"][h % 4]}` : NAMES[h % NAMES.length];
  // Masked, as listing sites show it, so a made-up number never reaches a real person.
  const phone = `05${[0, 2, 3, 4, 8][h % 5]}-${String(h % 1000).padStart(3, "0")}-XXXX`;
  const posted = new Date(d.seenAt).toLocaleDateString("he-IL");
  const photos = showcasePhotos(d.id);
  const specs: [string, string][] = [
    ["שנתון", String(d.year)], ["קילומטראז׳", kmFmt(d.km)], ["יד", d.hand ? String(d.hand) : "—"],
    ["הנעה", d.fuel ? FUEL_HE[d.fuel as Fuel] : "בנזין"], ["תיבת הילוכים", d.gearbox ? GEARBOX_HE[d.gearbox as Gearbox] : "אוטומטי"],
    ["מיקום", d.city ?? "—"], ["מוכר", d.sellerType === "dealer" ? "סוחר" : "פרטי"],
  ];
  return (
    <>
      <Header solid />
      <div className="page-head">
        <div className="container">
          <div className="crumbs-row"><BackButton /><div className="crumbs">ציד עסקאות / מודעה</div></div>
          <h1>{name}</h1>
          <p>{[d.city, d.sellerType === "dealer" ? "סוחר" : "מוכר פרטי", `פורסם ב־${posted}`].filter(Boolean).join(" · ")}</p>
        </div>
      </div>
      <div className="container detail">
        <div>
          <p className="demo-note">מודעה לדוגמה בחשבון ההדגמה: הפרטים והמוכר בדויים, התמונות הן של אותו דגם.</p>
          <Gallery images={d.images?.length ? d.images : d.imageUrl ? [d.imageUrl] : []} alt={name} />
          <div className="spec-table">{specs.map(([k, v]) => <div key={k}><span>{k}</span><strong>{v}</strong></div>)}</div>
          <h3 style={{ marginTop: 28 }}>תיאור</h3>
          <p style={{ color: "var(--ink-2)" }}>{name}, {kmFmt(d.km)}{d.hand ? `, יד ${d.hand}` : ""}. {LINES[h % LINES.length]}</p>
          {photos[0] && <p className="muted small">צילום: <a href={commonsPage(photos[0])} target="_blank" rel="noreferrer">ויקישיתוף</a></p>}
        </div>
        <aside className="detail__card">
          <div>
            <div className="detail__price num">{ils(d.price)}</div>
            {d.previousPrice && d.previousPrice > d.price && <div style={{ color: "var(--ink-3)", marginTop: 6 }}>ירד מ־<s className="num">{ils(d.previousPrice)}</s></div>}
          </div>
          <div className="ad-seller">
            <span className="header__avatar">{seller.slice(0, 1)}</span>
            <div><strong>{seller}</strong><span dir="ltr">{phone}</span></div>
          </div>
          <a className="btn btn--primary btn--block" href={`/dealer/calculator?id=${encodeURIComponent(d.id)}`}>חישוב עסקה</a>
        </aside>
      </div>
      <Footer />
    </>
  );
}
