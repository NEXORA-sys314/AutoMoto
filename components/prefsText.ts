import type { Preferences } from "@/lib/types";
import { BODY_HE, FUEL_HE, GEARBOX_HE, ils, makeHe } from "@/lib/i18n";

export function describePrefsHe(p: Preferences): string {
  const parts: string[] = [];
  if (p.models?.length) parts.push(p.models.join("/"));
  else if (p.makes?.length) parts.push(p.makes.map(makeHe).join("/"));
  if (p.bodyTypes?.length) parts.push(p.bodyTypes.map((b) => BODY_HE[b]).join("/"));
  if (p.fuel?.length) parts.push(p.fuel.map((f) => FUEL_HE[f]).join("/"));
  if (p.gearbox) parts.push(GEARBOX_HE[p.gearbox]);
  if (p.maxPrice) parts.push(`עד ${ils(p.maxPrice)}`);
  if (p.minYear) parts.push(`משנת ${p.minYear}`);
  return parts.join(" · ");
}
