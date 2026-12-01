import { redirect } from "next/navigation";

/** The assistant now lives docked beside the results on the search page. */
export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams;
  redirect(q ? `/search?chat=1&q=${encodeURIComponent(q.slice(0, 500))}` : "/search?chat=1");
}
