import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "AutoMoto — find the right car deal",
  description: "Car deals from Yad2, Facebook Marketplace and WhatsApp groups, ranked for you, with an AI assistant.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
