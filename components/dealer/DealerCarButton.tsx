"use client";
import Link from "next/link";
import { useDealer } from "./useDealer";

/** On a car page, approved dealers get a shortcut to the deal calculator for this listing. */
export default function DealerCarButton({ id }: { id: string }) {
  const { dealer } = useDealer();
  if (dealer?.status !== "approved") return null;
  return (
    <Link href={`/dealer/calculator?id=${encodeURIComponent(id)}`} className="btn btn--dealer btn--block">
      🧮 חישוב עסקה לסוחר: כמה מקסימום לשלם?
    </Link>
  );
}
