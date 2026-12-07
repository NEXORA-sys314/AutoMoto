import { z } from "zod";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { getClaude, MODEL } from "./claude";
import { DEFECTS, PHOTO_SLOTS, type InspectionFinding } from "./repairs";

/** Only photos the site itself stored (no fetching arbitrary URLs on the server's behalf). */
export const PHOTO_PREFIX = `${process.env.SUPABASE_URL}/storage/v1/object/public/automoto-photos/`;
export const ownPhoto = (u: unknown): u is string => typeof u === "string" && u.length < 400 && u.startsWith(PHOTO_PREFIX);

const Findings = z.object({
  findings: z.array(z.object({
    key: z.enum(DEFECTS.map((d) => d.key) as [string, ...string[]]).describe("Closest defect type"),
    label: z.string().describe("Short Hebrew description of what is visible"),
    photo: z.number().int().describe("1-based index of the photo that shows it"),
    confidence: z.enum(["high", "medium", "low"]),
  })),
  missing: z.array(z.string()).describe("Hebrew: photos or details still needed to assess the car (angles not shown, odometer unreadable, etc.)"),
  summary: z.string().describe("Two or three short Hebrew sentences: overall visible condition and what to check in person"),
});

/**
 * Visual inspection from photos. Reports only what is visible; never a mechanical diagnosis.
 * Returns null when no AI is configured (the dealer marks defects by hand instead).
 */
export async function inspectPhotos(car: { make: string; model: string; year: number; km?: number | null }, photos: { slot: string; url: string }[], notes?: string) {
  const claude = getClaude();
  if (!claude) return null;
  const label = (s: string) => PHOTO_SLOTS.find((x) => x.key === s)?.label ?? "תמונה מהגלריה";
  const content: ({ type: "text"; text: string } | { type: "image"; source: { type: "url"; url: string } })[] = [];
  photos.forEach((p, i) => { content.push({ type: "text", text: `Photo ${i + 1}: ${label(p.slot)}` }); content.push({ type: "image", source: { type: "url", url: p.url } }); });
  content.push({ type: "text", text: `Car: ${car.make} ${car.model} ${car.year}${car.km ? `, ${car.km} km` : ""}.${notes ? `\nDealer notes (may include a dictated description): ${notes.slice(0, 1500)}` : ""}\nList the visible defects.` });
  const res = await claude.messages.parse({
    model: MODEL, max_tokens: 6000,
    output_config: { effort: "low", format: zodOutputFormat(Findings) },
    system: "You help an Israeli used-car dealer inspect a car from photos. Report only defects you can actually see (body, paint, glass, lights, tires, rims, interior, warning lights on the dashboard, visible leaks). Never state a mechanical diagnosis or a cause you cannot see; for anything suspicious under the hood or on the dashboard use the matching defect type with low confidence. If an angle is missing or a photo is unclear, say so in missing. Hebrew text.",
    messages: [{ role: "user", content }],
  });
  const out = res.parsed_output;
  if (!out) return null;
  const findings: InspectionFinding[] = out.findings.map((f) => ({ key: f.key, label: f.label.slice(0, 120), area: DEFECTS.find((d) => d.key === f.key)?.area ?? "", photo: f.photo, confidence: f.confidence }));
  return { findings, missing: out.missing.slice(0, 8).map((s) => s.slice(0, 160)), summary: out.summary.slice(0, 600), at: new Date().toISOString() };
}

const Extracted = z.object({
  found: z.boolean().describe("False if no car for sale can be identified"),
  make: z.string().describe("English make, e.g. Toyota; empty if unknown"),
  model: z.string().describe("English model, e.g. Corolla; empty if unknown"),
  year: z.number().int().describe("0 if unknown"),
  km: z.number().describe("0 if unknown"),
  hand: z.number().int().describe("0 if unknown"),
  price: z.number().describe("Asking price in ILS, 0 if unknown"),
  gearbox: z.enum(["automatic", "manual", "unknown"]),
  fuel: z.enum(["petrol", "diesel", "hybrid", "plugin_hybrid", "electric", "unknown"]),
  city: z.string().describe("Hebrew, empty if unknown"),
});
export type ExtractedCar = z.infer<typeof Extracted>;

/** Car details from a screenshot of an ad or a photo. Never invents values: unknown stays 0/empty. */
export async function extractFromImage(url: string): Promise<ExtractedCar | null> {
  const claude = getClaude();
  if (!claude) return null;
  const res = await claude.messages.parse({
    model: MODEL, max_tokens: 3000,
    output_config: { effort: "low", format: zodOutputFormat(Extracted) },
    system: "Extract the car details from a screenshot of an Israeli used-car ad (Yad2, Facebook, WhatsApp) or a photo of a car. Read only what is written or clearly visible. Normalize make/model to English. Convert '85 אלף' to 85000. Use 0, empty or unknown for anything not shown; never guess the year or price from the look of the car.",
    messages: [{ role: "user", content: [{ type: "image", source: { type: "url", url } }, { type: "text", text: "Extract the details." }] }],
  });
  return res.parsed_output ?? null;
}
