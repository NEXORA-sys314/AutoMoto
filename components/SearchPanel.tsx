"use client";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import Link from "next/link";
import { CATALOG } from "@/lib/data/catalog";
import { CATEGORIES } from "@/lib/categories";
import { makeHe } from "@/lib/i18n";
import { Search } from "./Icons";

const PRICES = [30000, 50000, 75000, 100000, 125000, 150000, 200000, 250000, 300000];
const YEARS = Array.from({ length: 12 }, (_, i) => new Date().getFullYear() - i);
const KMS = [20000, 50000, 80000, 100000, 150000, 200000];
const k = (n: number) => `₪${(n / 1000).toLocaleString("he-IL")}K`;

export default function SearchPanel() {
  const router = useRouter();
  const [tab, setTab] = useState<"all" | "deals">("all");
  const [f, setF] = useState({ make: "", model: "", minPrice: "", maxPrice: "", minYear: "", maxKm: "", cat: "" });
  const [busy, setBusy] = useState(false);
  const makes = useMemo(() => [...new Set(CATALOG.map((c) => c.make))].sort((a, b) => makeHe(a).localeCompare(makeHe(b), "he")), []);
  const models = useMemo(() => CATALOG.filter((c) => c.make === f.make).map((c) => c.model), [f.make]);
  const set = (key: keyof typeof f) => (e: React.ChangeEvent<HTMLSelectElement>) =>
    setF((prev) => ({ ...prev, [key]: e.target.value, ...(key === "make" ? { model: "" } : {}) }));

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const q = new URLSearchParams(Object.entries(f).filter(([, v]) => v));
    if (tab === "deals") q.set("sort", "deal");
    router.push(`/search?${q}`);
  }

  return (
    <form className="search" onSubmit={submit} role="search" aria-label="חיפוש רכב">
      <div className="search__tabs" role="tablist">
        <button type="button" role="tab" aria-selected={tab === "all"} className={tab === "all" ? "on" : ""} onClick={() => setTab("all")}>כל הרכבים</button>
        <button type="button" role="tab" aria-selected={tab === "deals"} className={tab === "deals" ? "on" : ""} onClick={() => setTab("deals")}>רק עסקאות מתחת לשוק</button>
      </div>
      <div className="search__grid">
        <label className="field"><span>יצרן</span>
          <select value={f.make} onChange={set("make")}>
            <option value="">כל היצרנים</option>
            {makes.map((m) => <option key={m} value={m}>{makeHe(m)}</option>)}
          </select>
        </label>
        <label className="field"><span>דגם</span>
          <select value={f.model} onChange={set("model")} disabled={!f.make}>
            <option value="">{f.make ? "כל הדגמים" : "בחרו יצרן"}</option>
            {models.map((m) => <option key={m} value={m}>{m}</option>)}
          </select>
        </label>
        <div className="field"><span>טווח מחירים</span>
          <div className="field-pair">
            <select aria-label="מחיר מינימום" value={f.minPrice} onChange={set("minPrice")}>
              <option value="">מ־</option>{PRICES.map((p) => <option key={p} value={p}>{k(p)}</option>)}
            </select>
            <select aria-label="מחיר מקסימום" value={f.maxPrice} onChange={set("maxPrice")}>
              <option value="">עד</option>{PRICES.map((p) => <option key={p} value={p}>{k(p)}</option>)}
            </select>
          </div>
        </div>
        <label className="field"><span>שנת ייצור</span>
          <select value={f.minYear} onChange={set("minYear")}>
            <option value="">כל השנים</option>{YEARS.map((y) => <option key={y} value={y}>{y} ומעלה</option>)}
          </select>
        </label>
        <label className="field"><span>קילומטראז׳</span>
          <select value={f.maxKm} onChange={set("maxKm")}>
            <option value="">ללא הגבלה</option>{KMS.map((x) => <option key={x} value={x}>עד {x.toLocaleString("he-IL")} ק״מ</option>)}
          </select>
        </label>
        <label className="field"><span>קטגוריה</span>
          <select value={f.cat} onChange={set("cat")}>
            <option value="">כל הקטגוריות</option>{CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
          </select>
        </label>
        <button className="btn btn--primary search__go" disabled={busy}><Search /> {busy ? "מחפש…" : "חיפוש"}</button>
      </div>
      <div className="search__foot">
        <span>חיפושים פופולריים:</span>
        <Link href="/search?make=Toyota&model=Corolla">טויוטה קורולה</Link>
        <Link href="/search?cat=electric">רכב חשמלי</Link>
        <Link href="/search?cat=family&maxPrice=150000">משפחתי עד ₪150K</Link>
        <Link href="/search?cat=under50">עד ₪50,000</Link>
      </div>
    </form>
  );
}
