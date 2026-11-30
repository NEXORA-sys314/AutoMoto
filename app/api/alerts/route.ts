import { NextResponse } from "next/server";
import fs from "node:fs";
import path from "node:path";
import { allListings } from "@/lib/store";
import { rankListings } from "@/lib/scoring";
import type { Preferences } from "@/lib/types";

export const dynamic = "force-dynamic";

/**
 * Saves a deal alert. Storage is a JSON file (memory on read-only hosts) -
 * move to a database + email provider (e.g. Resend) to actually send alerts.
 */
const FILE = path.join(process.cwd(), "data", "alerts.json");
const memory: unknown[] = [];

export async function POST(req: Request) {
  const b = (await req.json().catch(() => null)) as { email?: string; make?: string; model?: string; maxPrice?: string } | null;
  const email = b?.email?.trim() ?? "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 200) return NextResponse.json({ error: "כתובת אימייל לא תקינה" }, { status: 400 });
  const prefs: Preferences = {};
  if (b?.make) prefs.makes = [b.make.slice(0, 40)];
  if (b?.model) prefs.models = [b.model.slice(0, 40)];
  const max = parseInt(b?.maxPrice ?? "", 10);
  if (Number.isFinite(max) && max > 0) prefs.maxPrice = max;
  const alert = { email, prefs, createdAt: new Date().toISOString() };
  memory.push(alert);
  try {
    const existing = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, "utf8")) : [];
    fs.mkdirSync(path.dirname(FILE), { recursive: true });
    fs.writeFileSync(FILE, JSON.stringify([...existing, alert], null, 2));
  } catch { /* read-only filesystem: kept in memory */ }
  const matchingNow = rankListings(allListings(), prefs, 1000).filter((s) => s.dealRating === "great" || s.dealRating === "good").length;
  return NextResponse.json({ ok: true, matchingNow });
}
