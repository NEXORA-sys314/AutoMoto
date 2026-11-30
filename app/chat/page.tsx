import type { Metadata } from "next";
import Header from "@/components/Header";
import ChatPage from "@/components/ChatPage";

export const metadata: Metadata = { title: "העוזר החכם — AutoMoto" };

export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams;
  return (
    <>
      <Header solid />
      <ChatPage q={q?.slice(0, 500)} />
    </>
  );
}
