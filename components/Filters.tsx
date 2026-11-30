"use client";
import type { Preferences } from "@/lib/types";

const FUELS = ["petrol", "hybrid", "plugin_hybrid", "electric", "diesel"] as const;
const BODIES = ["hatchback", "sedan", "crossover", "suv", "wagon", "minivan"] as const;

function num(v: string) { const n = parseInt(v.replace(/[^\d]/g, ""), 10); return Number.isFinite(n) && n > 0 ? n : undefined; }

export default function Filters({ prefs, onChange }: { prefs: Preferences; onChange: (p: Preferences) => void }) {
  const set = (patch: Partial<Preferences>) => onChange({ ...prefs, ...patch });
  const toggle = <T extends string>(arr: T[] | undefined, v: T) => {
    const s = new Set(arr ?? []);
    s.has(v) ? s.delete(v) : s.add(v);
    return s.size ? [...s] : undefined;
  };
  return (
    <div className="filters">
      <label>Max price (₪)
        <input inputMode="numeric" placeholder="e.g. 90000" value={prefs.maxPrice ?? ""} onChange={(e) => set({ maxPrice: num(e.target.value) })} />
      </label>
      <label>From year
        <input inputMode="numeric" placeholder="e.g. 2019" value={prefs.minYear ?? ""} onChange={(e) => set({ minYear: num(e.target.value) })} />
      </label>
      <label>Max km
        <input inputMode="numeric" placeholder="e.g. 100000" value={prefs.maxKm ?? ""} onChange={(e) => set({ maxKm: num(e.target.value) })} />
      </label>
      <label>Gearbox
        <select value={prefs.gearbox ?? ""} onChange={(e) => set({ gearbox: (e.target.value || undefined) as Preferences["gearbox"] })}>
          <option value="">Any</option><option value="automatic">Automatic</option><option value="manual">Manual</option>
        </select>
      </label>
      <div className="chips" aria-label="Fuel">
        {FUELS.map((f) => (
          <button key={f} className={prefs.fuel?.includes(f) ? "chip on" : "chip"} onClick={() => set({ fuel: toggle(prefs.fuel, f) })}>{f.replace("_", "-")}</button>
        ))}
      </div>
      <div className="chips" aria-label="Body type">
        {BODIES.map((b) => (
          <button key={b} className={prefs.bodyTypes?.includes(b) ? "chip on" : "chip"} onClick={() => set({ bodyTypes: toggle(prefs.bodyTypes, b) })}>{b}</button>
        ))}
      </div>
      {(prefs.makes?.length || prefs.models?.length || prefs.priorities?.length) ? (
        <div className="chips">
          {[...(prefs.models ?? prefs.makes ?? []), ...(prefs.priorities ?? [])].map((x) => <span key={x} className="chip on static">{x}</span>)}
        </div>
      ) : null}
      <button className="link" onClick={() => onChange({})}>Clear all</button>
    </div>
  );
}
