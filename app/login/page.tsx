import type { Metadata } from "next";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import AuthForm from "@/components/AuthForm";

export const metadata: Metadata = { title: "התחברות והרשמה", robots: { index: false, follow: true } };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ mode?: string }> }) {
  const register = (await searchParams).mode === "register";
  return (
    <>
      <Header solid />
      <section className="section section--soft auth-page">
        <div className="container"><AuthForm initial={register ? "register" : "login"} /></div>
      </section>
      <Footer />
    </>
  );
}
