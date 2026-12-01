"use client";
import { useMemo, useRef, useState } from "react";
import type { BodyType, Fuel } from "@/lib/types";
import type { RegistryCar } from "@/lib/registry";
import { CATALOG } from "@/lib/data/catalog";
import { BODY_HE, FUEL_HE, MAKE_HE, makeHe } from "@/lib/i18n";
import { Check, X } from "./Icons";

const YEARS = Array.from({ length: 30 }, (_, i) => new Date().getFullYear() - i);
const FUELS: Fuel[] = ["petrol", "hybrid", "plugin_hybrid", "electric", "diesel"];
const BODIES: BodyType[] = ["hatchback", "sedan", "crossover", "suv", "wagon", "minivan", "pickup", "coupe"];
const digits = (v: string) => v.replace(/[^\d]/g, "");
const fmt = (v: string) => (v ? Number(v).toLocaleString("he-IL") : "");

/** Shrink a photo in the browser before upload (faster, and keeps the 3MB limit). */
async function shrink(file: File, max: number, quality = 0.82): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * scale); c.height = Math.round(bmp.height * scale);
  c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("encode"))), "image/jpeg", quality));
}
const toDataUrl = (b: Blob) => new Promise<string>((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = rej; r.readAsDataURL(b); });

export default function SellForm() {
  const makes = useMemo(() => [...new Set([...CATALOG.map((c) => c.make), ...Object.keys(MAKE_HE)])].sort((a, b) => makeHe(a).localeCompare(makeHe(b), "he")), []);
  const [plate, setPlate] = useState("");
  const [reg, setReg] = useState<{ kind: "idle" | "busy" | "ok" | "err"; car?: RegistryCar; msg?: string }>({ kind: "idle" });
  const [car, setCar] = useState({ make: "", model: "", year: "", km: "", hand: "2", price: "", gearbox: "automatic", fuel: "", bodyType: "", color: "", city: "", description: "" });
  const [photos, setPhotos] = useState<string[]>([]);
  const [uploading, setUploading] = useState(0);
  const [seller, setSeller] = useState({ fullName: "", idNumber: "", phone: "", email: "", showPhone: true });
  const [license, setLicense] = useState<string>("");
  const [owner, setOwner] = useState(false);
  const [consent, setConsent] = useState(false);
  const [state, setState] = useState<{ kind: "idle" | "busy" | "err" | "ok"; msg?: string }>({ kind: "idle" });
  const photoInput = useRef<HTMLInputElement>(null);
  const locked = reg.kind === "ok" && reg.car?.status === "active";
  const setC = (p: Partial<typeof car>) => setCar({ ...car, ...p });
  const models = CATALOG.filter((c) => c.make === car.make).map((c) => c.model);

  async function lookup() {
    const p = digits(plate);
    if (p.length < 5) return setReg({ kind: "err", msg: "הזינו מספר רישוי של 7 או 8 ספרות" });
    setReg({ kind: "busy" });
    try {
      const res = await fetch(`/api/registry?plate=${p}`);
      const data = await res.json();
      if (!res.ok) return setReg({ kind: "err", msg: data.error });
      const r = data as RegistryCar;
      if (r.status === "not_found") return setReg({ kind: "err", msg: "לא נמצא רכב פעיל עם מספר הרישוי הזה. בדקו שהמספר נכון." });
      if (r.status === "cancelled") return setReg({ kind: "err", car: r, msg: "לפי משרד התחבורה הרכב ירד מהכביש בביטול סופי ולא ניתן לפרסם אותו." });
      setReg({ kind: "ok", car: r });
      setCar((c) => ({ ...c, make: r.make ?? c.make, model: r.model ?? c.model, year: r.year ? String(r.year) : c.year, color: r.color ?? c.color, fuel: r.fuel ?? c.fuel }));
    } catch {
      setReg({ kind: "err", msg: "לא הצלחנו לבדוק מול משרד התחבורה כרגע. אפשר למלא את הפרטים ידנית." });
    }
  }

  async function addPhotos(files: FileList | null) {
    if (!files) return;
    const list = [...files].slice(0, 12 - photos.length);
    setUploading((n) => n + list.length);
    for (const f of list) {
      try {
        const blob = await shrink(f, 1600);
        const res = await fetch("/api/sell/photo", { method: "POST", headers: { "content-type": "image/jpeg" }, body: blob });
        const data = await res.json();
        if (res.ok) setPhotos((p) => [...p, data.url]); else setState({ kind: "err", msg: data.error });
      } catch { setState({ kind: "err", msg: "לא הצלחנו לקרוא את אחת התמונות" }); }
      setUploading((n) => n - 1);
    }
    if (photoInput.current) photoInput.current.value = "";
  }

  async function addLicense(file?: File) {
    if (!file) return;
    try { setLicense(await toDataUrl(await shrink(file, 1800, 0.85))); } catch { setState({ kind: "err", msg: "לא הצלחנו לקרוא את צילום הרישיון" }); }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (photos.length < 3) return setState({ kind: "err", msg: "צריך להעלות לפחות 3 תמונות של הרכב" });
    if (!license) return setState({ kind: "err", msg: "צריך לצרף צילום של רישיון הרכב" });
    setState({ kind: "busy" });
    try {
      const res = await fetch("/api/sell", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({
          plate: digits(plate),
          car: {
            make: car.make, model: car.model, year: Number(car.year), km: Number(car.km || 0), hand: Number(car.hand), price: Number(car.price),
            gearbox: car.gearbox, fuel: car.fuel, bodyType: car.bodyType || undefined, color: car.color || undefined, city: car.city, description: car.description || undefined,
          },
          photos, seller, licenseDoc: license, ownerDeclaration: owner, privacyConsent: consent,
        }),
      });
      const data = await res.json();
      if (!res.ok) return setState({ kind: "err", msg: data.error });
      setState({ kind: "ok" });
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch { setState({ kind: "err", msg: "השליחה נכשלה. בדקו את החיבור ונסו שוב." }); }
  }

  if (state.kind === "ok") {
    return (
      <div className="sell-done" role="status">
        <span className="sell-done__ic"><Check /></span>
        <h2>המודעה נשלחה לבדיקה</h2>
        <p>נבדוק שהשם ומספר תעודת הזהות תואמים לרישיון הרכב, ונפרסם את המודעה בדרך כלל תוך יום עסקים. אישור יישלח לכתובת {seller.email}.</p>
      </div>
    );
  }

  return (
    <form className="sell" onSubmit={submit}>
      <fieldset className="sell__step">
        <legend><span>1</span> מספר רישוי</legend>
        <p className="sell__hint">נשלוף את פרטי הרכב ממאגר משרד התחבורה ונוודא שהרכב פעיל ולא ירד מהכביש.</p>
        <div className="sell__plate">
          <input className="plate-input num" dir="ltr" inputMode="numeric" required placeholder="12-345-67" value={plate} onChange={(e) => { setPlate(e.target.value); setReg({ kind: "idle" }); }} aria-label="מספר רישוי" maxLength={10} />
          <button type="button" className="btn btn--ghost" onClick={lookup} disabled={reg.kind === "busy"}>{reg.kind === "busy" ? "בודק…" : "בדיקה במשרד התחבורה"}</button>
        </div>
        {reg.kind === "ok" && reg.car && (
          <div className="sell__reg">
            <strong><Check size={16} /> נמצא במשרד התחבורה: {reg.car.makeHe} {reg.car.model} {reg.car.year}</strong>
            <span>{[reg.car.trim && `גימור ${reg.car.trim}`, reg.car.color && `צבע ${reg.car.color}`, reg.car.ownership && `בעלות ${reg.car.ownership}`, reg.car.testValidUntil && `טסט עד ${new Date(reg.car.testValidUntil).toLocaleDateString("he-IL")}`].filter(Boolean).join(" · ")}</span>
          </div>
        )}
        {reg.kind === "err" && <p className="form-msg form-msg--err">{reg.msg}</p>}
      </fieldset>

      <fieldset className="sell__step">
        <legend><span>2</span> פרטי הרכב</legend>
        <div className="sell__grid">
          <label className="field"><span>יצרן *</span>
            <select required value={car.make} disabled={locked && !!reg.car?.make} onChange={(e) => setC({ make: e.target.value, model: "" })}>
              <option value="">בחרו יצרן</option>{makes.map((m) => <option key={m} value={m}>{makeHe(m)}</option>)}
            </select>
          </label>
          <label className="field"><span>דגם *</span>
            <input required list="sell-models" value={car.model} readOnly={locked && !!reg.car?.model} onChange={(e) => setC({ model: e.target.value })} placeholder="לדוגמה Corolla" />
            <datalist id="sell-models">{models.map((m) => <option key={m} value={m} />)}</datalist>
          </label>
          <label className="field"><span>שנת ייצור *</span>
            <select required value={car.year} disabled={locked && !!reg.car?.year} onChange={(e) => setC({ year: e.target.value })}>
              <option value="">בחרו שנה</option>{YEARS.map((y) => <option key={y} value={y}>{y}</option>)}
            </select>
          </label>
          <label className="field"><span>קילומטראז׳ *</span><input required inputMode="numeric" placeholder="85,000" value={fmt(car.km)} onChange={(e) => setC({ km: digits(e.target.value) })} /></label>
          <label className="field"><span>יד *</span>
            <select value={car.hand} onChange={(e) => setC({ hand: e.target.value })}>{[1, 2, 3, 4, 5, 6, 7].map((h) => <option key={h} value={h}>יד {h}</option>)}</select>
          </label>
          <label className="field"><span>מחיר מבוקש (₪) *</span><input required inputMode="numeric" placeholder="92,000" value={fmt(car.price)} onChange={(e) => setC({ price: digits(e.target.value) })} /></label>
          <label className="field"><span>תיבת הילוכים *</span>
            <select value={car.gearbox} onChange={(e) => setC({ gearbox: e.target.value })}><option value="automatic">אוטומטית</option><option value="manual">ידנית</option></select>
          </label>
          <label className="field"><span>סוג מנוע *</span>
            <select required value={car.fuel} onChange={(e) => setC({ fuel: e.target.value })}><option value="">בחרו</option>{FUELS.map((f) => <option key={f} value={f}>{FUEL_HE[f]}</option>)}</select>
          </label>
          <label className="field"><span>סוג רכב</span>
            <select value={car.bodyType} onChange={(e) => setC({ bodyType: e.target.value })}><option value="">בחרו</option>{BODIES.map((b) => <option key={b} value={b}>{BODY_HE[b]}</option>)}</select>
          </label>
          <label className="field"><span>צבע</span><input value={car.color} onChange={(e) => setC({ color: e.target.value })} placeholder="לבן" /></label>
          <label className="field"><span>עיר *</span><input required value={car.city} onChange={(e) => setC({ city: e.target.value })} placeholder="ראשון לציון" /></label>
        </div>
        <label className="field"><span>תיאור (לא חובה)</span>
          <textarea rows={4} dir="auto" maxLength={2000} value={car.description} onChange={(e) => setC({ description: e.target.value })} placeholder="טיפולים במוסך מורשה, צמיגים חדשים, ללא תאונות…" />
        </label>
      </fieldset>

      <fieldset className="sell__step">
        <legend><span>3</span> תמונות הרכב</legend>
        <p className="sell__hint">לפחות 3 תמונות, עד 12. התמונה הראשונה תהיה תמונת השער. כדאי לצלם מבחוץ מכל הצדדים, את תא הנוסעים ואת לוח השעונים.</p>
        <div className="sell__photos">
          {photos.map((u, i) => (
            <div key={u} className="sell__photo">
              <img src={u} alt={`תמונה ${i + 1}`} />
              {i === 0 && <span className="sell__cover">שער</span>}
              <button type="button" aria-label="הסרת תמונה" onClick={() => setPhotos(photos.filter((x) => x !== u))}><X size={14} /></button>
            </div>
          ))}
          {Array.from({ length: uploading }, (_, i) => <div key={`u${i}`} className="sell__photo skeleton" />)}
          {photos.length + uploading < 12 && (
            <label className="sell__add">
              <input ref={photoInput} type="file" accept="image/*" multiple hidden onChange={(e) => addPhotos(e.target.files)} />
              <b>+</b><span>הוספת תמונות</span>
            </label>
          )}
        </div>
      </fieldset>

      <fieldset className="sell__step">
        <legend><span>4</span> פרטי המוכר ואימות בעלות</legend>
        <p className="sell__hint">כדי שלא יימכרו באתר רכבים גנובים, כל מודעה נבדקת מול רישיון הרכב לפני פרסום. השם ומספר תעודת הזהות צריכים להתאים לבעלים הרשומים ברישיון. תעודת הזהות וצילום הרישיון לא מוצגים לאף אחד.</p>
        <div className="sell__grid">
          <label className="field"><span>שם מלא (כמו ברישיון) *</span><input required autoComplete="name" value={seller.fullName} onChange={(e) => setSeller({ ...seller, fullName: e.target.value })} /></label>
          <label className="field"><span>מספר תעודת זהות *</span><input required inputMode="numeric" autoComplete="off" maxLength={9} value={seller.idNumber} onChange={(e) => setSeller({ ...seller, idNumber: digits(e.target.value) })} /></label>
          <label className="field"><span>טלפון *</span><input required type="tel" dir="ltr" autoComplete="tel" placeholder="050-000-0000" value={seller.phone} onChange={(e) => setSeller({ ...seller, phone: e.target.value })} /></label>
          <label className="field"><span>אימייל *</span><input required type="email" dir="ltr" autoComplete="email" value={seller.email} onChange={(e) => setSeller({ ...seller, email: e.target.value })} /></label>
        </div>
        <label className="check"><input type="checkbox" checked={seller.showPhone} onChange={(e) => setSeller({ ...seller, showPhone: e.target.checked })} /> להציג את מספר הטלפון לקונים במודעה</label>

        <div className="sell__license">
          <div>
            <strong>צילום רישיון הרכב *</strong>
            <span>צילום ברור של הרישיון (הצד עם פרטי הבעלים) או אישור בעלות ממשרד הרישוי.</span>
          </div>
          {license ? (
            <div className="sell__license-prev"><img src={license} alt="רישיון הרכב" /><button type="button" className="textlink" onClick={() => setLicense("")}>החלפה</button></div>
          ) : (
            <label className="btn btn--ghost">
              <input type="file" accept="image/*" capture="environment" hidden onChange={(e) => addLicense(e.target.files?.[0])} />
              צילום או העלאה
            </label>
          )}
        </div>
      </fieldset>

      <div className="sell__confirm">
        <label className="check"><input type="checkbox" required checked={owner} onChange={(e) => setOwner(e.target.checked)} /> אני הבעלים הרשום של הרכב (או מורשה למכור אותו), והפרטים שמסרתי נכונים *</label>
        <label className="check"><input type="checkbox" required checked={consent} onChange={(e) => setConsent(e.target.checked)} /> אני מסכים/ה ל<a href="/privacy" target="_blank">מדיניות הפרטיות</a> ולשמירת הפרטים לצורך אימות הבעלות *</label>
      </div>

      {state.kind === "err" && <p className="form-msg form-msg--err" role="alert">{state.msg}</p>}
      <button className="btn btn--primary btn--lg" disabled={state.kind === "busy" || uploading > 0}>{state.kind === "busy" ? "שולח…" : uploading ? "מעלה תמונות…" : "שליחת המודעה לבדיקה"}</button>
    </form>
  );
}
