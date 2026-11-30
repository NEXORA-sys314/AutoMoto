import type { Metadata, Viewport } from "next";
import "./globals.css";
import SyncBoot from "@/components/SyncBoot";

export const metadata: Metadata = {
  title: "AutoMoto — העסקה הבאה שלך על גלגלים",
  description: "עסקאות רכב מיד2, Facebook Marketplace וקבוצות וואטסאפ — מדורגות לפי שווי שוק, עם עוזר חכם שמוצא לכם את ההתאמה.",
};
export const viewport: Viewport = { themeColor: "#101C2C" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="he" dir="rtl">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link href="https://fonts.googleapis.com/css2?family=Heebo:wght@300;400;500;600;700;800&display=swap" rel="stylesheet" />
        <link rel="preconnect" href="https://images.unsplash.com" />
      </head>
      <body>{children}<SyncBoot /></body>
    </html>
  );
}
