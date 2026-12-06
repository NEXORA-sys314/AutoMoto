import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SITE_URL, slug } from "@/lib/site";
import Link from "next/link";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import Gallery from "@/components/Gallery";
import BackButton from "@/components/BackButton";
import DealCard from "@/components/DealCard";
import CarActions from "@/components/CarActions";
import DealerCarButton from "@/components/dealer/DealerCarButton";
import LeadForm from "@/components/LeadForm";
import { getPool } from "@/lib/pool";
import { rankListings, scoreListing } from "@/lib/scoring";
import { listingImage } from "@/lib/images";
import { BODY_HE, DEAL_HE, FUEL_HE, GEARBOX_HE, SOURCE_HE, ils, kmFmt, makeHe } from "@/lib/i18n";

export const dynamic = "force-dynamic";

type P = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { id } = await params;
  const l = (await getPool()).find((x) => x.id === id);
  if (!l) return { title: "הרכב לא נמצא", robots: { index: false } };
  const name = `${makeHe(l.make)} ${l.model} ${l.year}`;
  const bits = [l.hand ? `יד ${l.hand}` : null, l.km ? kmFmt(l.km) : null, l.gearbox ? GEARBOX_HE[l.gearbox] : null, l.city].filter(Boolean).join(", ");
  const image = l.imageUrl ?? l.images?.[0];
  return {
    title: `${name} למכירה — ${ils(l.price)}`,
    description: `${name} למכירה ב־${ils(l.price)}${bits ? `: ${bits}` : ""}. השוואה לשווי השוק, היסטוריית מחיר ורכבים דומים ב־AutoMoto.`,
    alternates: { canonical: `/car/${l.id}` },
    robots: l.id.startsWith("demo-") || l.id.startsWith("mine-") ? { index: false, follow: true } : undefined,
    openGraph: { title: `${name} · ${ils(l.price)}`, ...(image ? { images: [{ url: image }] } : {}) },
  };
}

export default async function CarPage({ params }: P) {
  const { id } = await params;
  const pool = await getPool();
  const l = pool.find((x) => x.id === id);
  if (!l) notFound();
  const s = scoreListing(l, {}, pool);
  const name = `${makeHe(l.make)} ${l.model} ${l.year}`;
  const savePct = (1 - l.price / s.market.estimate) * 100;
  // Pin position on the market range bar (RTL: low on the right).
  const span = s.market.high - s.market.low;
  const pos = Math.max(2, Math.min(98, ((l.price - s.market.low) / (span || 1)) * 100));
  const similar = rankListings(pool, { makes: [l.make], models: [l.model] }, 5).filter((x) => x.listing.id !== l.id).slice(0, 3);
  const specs: [string, string][] = [
    ["שנתון", String(l.year)], ["קילומטראז׳", kmFmt(l.km)], ["יד", l.hand ? String(l.hand) : "—"],
    ["הנעה", l.fuel ? FUEL_HE[l.fuel] : "—"], ["תיבת הילוכים", l.gearbox ? GEARBOX_HE[l.gearbox] : "—"], ["סוג", l.bodyType ? BODY_HE[l.bodyType] : "—"],
    ["נפח מנוע", l.engineCc ? `${l.engineCc.toLocaleString("he-IL")} סמ״ק` : "—"], ["מיקום", l.city ?? "—"], ["מקור", l.verified ? (l.sellerType === "dealer" ? `סוחר מאומת · ${l.contact?.name ?? ""}` : "מוכר פרטי, בעלות מאומתת") : SOURCE_HE[l.source]],
    ...(l.color ? [["צבע", l.color] as [string, string]] : []),
    ...(l.testValidUntil ? [["טסט בתוקף עד", new Date(l.testValidUntil).toLocaleDateString("he-IL")] as [string, string]] : []),
  ];
  return (
    <>
      <Header solid />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({
        "@context": "https://schema.org", "@type": "Car", name, brand: { "@type": "Brand", name: l.make }, model: l.model,
        vehicleModelDate: String(l.year), ...(l.km ? { mileageFromOdometer: { "@type": "QuantitativeValue", value: l.km, unitCode: "KMT" } } : {}),
        ...(l.fuel ? { fuelType: FUEL_HE[l.fuel] } : {}), ...(l.gearbox ? { vehicleTransmission: GEARBOX_HE[l.gearbox] } : {}),
        ...(l.color ? { color: l.color } : {}), ...(l.hand ? { numberOfPreviousOwners: l.hand - 1 } : {}),
        image: l.images?.length ? l.images.slice(0, 6) : l.imageUrl ? [l.imageUrl] : undefined, itemCondition: "https://schema.org/UsedCondition",
        offers: { "@type": "Offer", price: l.price, priceCurrency: "ILS", availability: "https://schema.org/InStock", url: `${SITE_URL}/car/${l.id}`, ...(l.city ? { areaServed: l.city } : {}) },
      }).replace(/</g, "\\u003c") }} />
      <div className="page-head">
        <div className="container">
          <div className="crumbs-row"><BackButton /><div className="crumbs"><Link href="/">דף הבית</Link> / <Link href={`/cars/${slug(l.make)}`}>{makeHe(l.make)}</Link> / <Link href={`/cars/${slug(l.make)}/${slug(l.model)}`}>{l.model}</Link> / {l.year}</div></div>
          <h1>{name}</h1>
          <p>{[l.city, l.sellerType === "dealer" ? "סוחר" : l.sellerType === "private" ? "מוכר פרטי" : null, l.id.startsWith("y2-") || l.id.startsWith("fb-") ? `${l.id.startsWith("y2-") ? "ביד2" : "ב־Marketplace"} מאז ${new Date(l.firstSeen ?? l.postedAt).toLocaleDateString("he-IL")}` : `פורסם ב־${new Date(l.postedAt).toLocaleDateString("he-IL")}`].filter(Boolean).join(" · ")}</p>
        </div>
      </div>
      <div className="container detail">
        <div>
          <Gallery images={l.images?.length ? l.images : [listingImage(l, 1600)]} alt={name} illustrative={!l.imageUrl} />
          <div className="spec-table">{specs.map(([k, v]) => <div key={k}><span>{k}</span><strong>{v}</strong></div>)}</div>
          {(l.priceHistory?.length ?? 0) > 1 || l.previousPrice ? (
            <>
              <h3 style={{ marginTop: 28 }}>היסטוריית מחיר</h3>
              <table className="price-history">
                <thead><tr><th>תאריך</th><th>מחיר</th><th>שינוי</th></tr></thead>
                <tbody>
                  {[...(l.priceHistory ?? [])].reverse().map((h, i, arr) => {
                    const prev = arr[i + 1]?.price;
                    return (
                      <tr key={h.at}>
                        <td>{new Date(h.at).toLocaleDateString("he-IL")}</td>
                        <td className="num">{ils(h.price)}</td>
                        <td className={prev && h.price < prev ? "pos" : prev && h.price > prev ? "neg" : ""}>{prev ? `${h.price < prev ? "▼" : "▲"} ${ils(Math.abs(h.price - prev))}` : "—"}</td>
                      </tr>
                    );
                  })}
                  {l.previousPrice && !(l.priceHistory?.length ?? 0) && (
                    <tr><td>לפני הירידה האחרונה</td><td className="num">{ils(l.previousPrice)}</td><td>—</td></tr>
                  )}
                </tbody>
              </table>
            </>
          ) : null}
          {l.rawText && (<><h3 style={{ marginTop: 28 }}>טקסט המודעה המקורי</h3><div className="raw-text" dir="auto">{l.rawText}</div></>)}
          {l.description && !l.rawText && <p style={{ marginTop: 24, color: "var(--ink-2)" }}>{l.description}</p>}
        </div>
        <aside className="detail__card">
          {l.verified && <div className="verified-badge">{l.sellerType === "dealer" ? `✓ סוחר מאומת · ${l.contact?.name ?? ""} · מספר הרישוי נבדק מול משרד התחבורה` : "✓ בעלות מאומתת · נבדק מול רישיון הרכב ומשרד התחבורה"}</div>}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span className={`save-pill ${savePct >= 1 ? "" : "save-pill--neutral"}`}>{savePct >= 1 ? `${Math.round(savePct)}% מתחת לשוק` : DEAL_HE[s.dealRating]}</span>
          </div>
          <div>
            <div className="detail__price num">{ils(l.price)}</div>
            <div style={{ color: "var(--ink-3)", marginTop: 6 }}>שווי שוק מוערך <s className="num">{ils(s.market.estimate)}</s></div>
          </div>
          <div>
            <div className="range" aria-label={`המחיר ביחס לטווח השוק ${ils(s.market.low)}–${ils(s.market.high)}`}>
              <div className="range__pin" style={{ right: `${pos}%` }}><span>המחיר הזה</span></div>
            </div>
            <div className="range__labels"><span className="num">{ils(s.market.low)}</span><span>טווח שוק</span><span className="num">{ils(s.market.high)}</span></div>
            <p style={{ fontSize: 12.5, color: "var(--ink-3)", margin: "8px 0 0" }}>
              {s.market.method === "comparables" ? `מבוסס על ${s.market.comparables} רכבים דומים` : s.market.method === "pricelist" ? "מבוסס על מחירון משרד התחבורה ומודל פחת" : "מבוסס על מודל פחת לדגם"} · אומדן בלבד
            </p>
          </div>
          <ul className="checklist">
            {s.reasons.map((r) => <li key={r}><span className="ok">✓</span>{r}</li>)}
            {s.warnings.map((w) => <li key={w}><span className="warn">!</span>{w}</li>)}
          </ul>
          <CarActions id={l.id} name={name} url={l.sourceUrl} contact={l.contact} via={l.id.startsWith("y2-") ? "יד2" : l.id.startsWith("fb-") ? "Marketplace" : l.id.startsWith("fz-") ? "freesbe" : l.id.startsWith("cw-") ? "carwiz" : undefined} />
          {/^dl-[0-9a-f]{12}$/.test(l.id) && <LeadForm listingId={l.id} carName={name} dealerName={l.contact?.name ?? "הסוחר"} />}
          <DealerCarButton id={l.id} />
        </aside>
      </div>
      {similar.length > 0 && (
        <section className="section section--soft" style={{ paddingBlock: 64 }}>
          <div className="container">
            <div className="section__head"><h2 style={{ fontSize: 28 }}>רכבים דומים</h2></div>
            <div className="deals-grid">{similar.map((x) => <DealCard key={x.listing.id} s={x} />)}</div>
          </div>
        </section>
      )}
      <Footer />
    </>
  );
}
