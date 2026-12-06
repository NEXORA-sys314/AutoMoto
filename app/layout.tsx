import type { Metadata, Viewport } from "next";
import "./globals.css";
import SyncBoot from "@/components/SyncBoot";
import { SITE_NAME, SITE_URL } from "@/lib/site";

const DESCRIPTION = "רכבים יד שנייה למכירה מיד2, Facebook Marketplace ומגרשים, במקום אחד. כל רכב מושווה לשווי השוק, עם מחשבון שווי רכב ועוזר חכם שמוצא לכם את העסקה הנכונה.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: "AutoMoto — רכבים יד שנייה למכירה, מושווים לשווי השוק", template: "%s | AutoMoto" },
  description: DESCRIPTION,
  applicationName: SITE_NAME,
  keywords: ["רכב יד שנייה", "רכבים למכירה", "יד2 רכבים", "מחירון רכב", "שווי רכב", "מחשבון שווי רכב", "קניית רכב", "מכירת רכב", "רכב משומש"],
  openGraph: { type: "website", locale: "he_IL", siteName: SITE_NAME, url: SITE_URL, title: "AutoMoto — העסקה הבאה שלך על גלגלים", description: DESCRIPTION, images: [{ url: "/og.png", width: 1200, height: 630, alt: "AutoMoto" }] },
  twitter: { card: "summary_large_image", title: "AutoMoto — העסקה הבאה שלך על גלגלים", description: DESCRIPTION, images: ["/og.png"] },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large" } },
  formatDetection: { telephone: false },
};
export const viewport: Viewport = { themeColor: "#0B0D10" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="he" dir="rtl">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link href="https://fonts.googleapis.com/css2?family=Heebo:wght@300;400;500;600;700;800&family=Inter:wght@400;500;600;700;800&display=swap" rel="stylesheet" />
        <link rel="preconnect" href="https://images.unsplash.com" />
      </head>
      <body><a className="skip-link" href="#main">דילוג לתוכן</a>{children}<SyncBoot /></body>
    </html>
  );
}
