import type { Metadata } from "next";
import Header from "@/components/Header";
import AdminSell from "@/components/AdminSell";

export const metadata: Metadata = { title: "בדיקת מודעות", robots: { index: false, follow: false } };

export default function Page() {
  return (<><Header solid /><AdminSell /></>);
}
