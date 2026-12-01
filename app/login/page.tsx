import type { Metadata } from "next";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import AuthForm from "@/components/AuthForm";

export const metadata: Metadata = { title: "התחברות והרשמה", robots: { index: false, follow: true } };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ mode?: string; role?: string; next?: string; demo?: string }> }) {
  const sp = await searchParams;
  const register = sp.mode === "register";
  const next = sp.next?.startsWith("/") && !sp.next.startsWith("//") ? sp.next : undefined;
  return (
    <>
      <Header solid />
      <section className="section section--soft auth-page">
        <div className="container"><AuthForm initial={register ? "register" : "login"} initialRole={sp.role === "dealer" ? "dealer" : undefined} next={next} demo={sp.demo === "1"} /></div>
      </section>
      <Footer />
    </>
  );
}
