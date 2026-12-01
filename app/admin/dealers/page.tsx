import type { Metadata } from "next";
import Header from "@/components/Header";
import AdminDealers from "@/components/AdminDealers";

export const metadata: Metadata = { title: "אישור סוחרים", robots: { index: false, follow: false } };

export default function Page() {
  return (<><Header solid /><AdminDealers /></>);
}
