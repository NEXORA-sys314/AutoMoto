import { redirect } from "next/navigation";

/** Importing now lives at the bottom of the sell page. */
export default async function Page({ searchParams }: { searchParams: Promise<{ via?: string }> }) {
  const { via } = await searchParams;
  redirect(via ? `/sell?via=${encodeURIComponent(via)}#import` : "/sell#import");
}
