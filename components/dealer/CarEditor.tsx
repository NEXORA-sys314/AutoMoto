"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabaseBrowser";
import { COST_PRESETS } from "@/lib/flip";
import { CAR_STATUS_HE, carProfit, carTitle, newTaskId, prepCost, type DealerCar, type PrepTask } from "@/lib/dealerTypes";
import { MAKE_HE, ils, makeHe } from "@/lib/i18n";
import { X } from "../Icons";
import { dealerFetch, type Dealer } from "./useDealer";

const n = (v: string) => { const x = parseInt(v.replace(/[^\d]/g, ""), 10); return Number.isFinite(x) ? x : null; };
const fmt = (v?: number | null) => (v ? v.toLocaleString("he-IL") : "");
const MAKES = Object.keys(MAKE_HE).sort((a, b) => makeHe(a).localeCompare(makeHe(b), "he"));

async function shrink(file: File, max = 1600): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * scale); c.height = Math.round(bmp.height * scale);
  c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("encode"))), "image/jpeg", 0.82));
}

function NewCar({ onSaved }: { onSaved: () => void }) {
  const [f, setF] = useState({ make: "", model: "", year: "", km: "", plate: "", bought: "", target: "" });
  const [err, setErr] = useState("");
  const set = (p: Partial<typeof f>) => setF({ ...f, ...p });
  return (
    <form className="editor__form" onSubmit={async (e) => {
      e.preventDefault();
      const { error } = await supabase()!.from("automoto_dealer_cars").insert({
        make: f.make, model: f.model.trim(), year: n(f.year), km: n(f.km), plate: f.plate.trim() || null,
        bought_price: n(f.bought), target_price: n(f.target), status: "bought", bought_at: new Date().toISOString().slice(0, 10), tasks: [],
      });
      if (error) return setErr("השמירה נכשלה. בדקו את הפרטים.");
      onSaved();
    }}>
      <div className="field-pair">
        <label className="field"><span>יצרן *</span>
          <select required value={f.make} onChange={(e) => set({ make: e.target.value })}><option value="">בחרו</option>{MAKES.map((m) => <option key={m} value={m}>{makeHe(m)}</option>)}</select>
        </label>
        <label className="field"><span>דגם *</span><input required value={f.model} onChange={(e) => set({ model: e.target.value })} /></label>
      </div>
      <div className="field-pair">
        <label className="field"><span>שנה *</span><input required inputMode="numeric" value={f.year} onChange={(e) => set({ year: e.target.value.replace(/\D/g, "").slice(0, 4) })} /></label>
        <label className="field"><span>ק״מ</span><input inputMode="numeric" value={f.km} onChange={(e) => set({ km: fmt(n(e.target.value)) })} /></label>
      </div>
      <label className="field"><span>מספר רישוי</span><input dir="ltr" autoComplete="off" spellCheck={false} value={f.plate} onChange={(e) => set({ plate: e.target.value })} /></label>
      <div className="field-pair">
        <label className="field"><span>מחיר קנייה (₪)</span><input inputMode="numeric" value={f.bought} onChange={(e) => set({ bought: fmt(n(e.target.value)) })} /></label>
        <label className="field"><span>מחיר מכירה מתוכנן (₪)</span><input inputMode="numeric" value={f.target} onChange={(e) => set({ target: fmt(n(e.target.value)) })} /></label>
      </div>
      {err && <p className="form-msg form-msg--err">{err}</p>}
      <button className="btn btn--primary">הוספה למלאי</button>
    </form>
  );
}

/** Side panel for one car: prep tasks, money, details, photos, publishing and the sale. */
export default function CarEditor({ car, dealer, leads, onClose, onSaved, onPatch }: {
  car: DealerCar | null; dealer: Dealer; leads: number; onClose: () => void; onSaved: () => void; onPatch: (p: Partial<DealerCar>) => void;
}) {
  const [newTask, setNewTask] = useState({ key: "", label: "", cost: "" });
  const [selling, setSelling] = useState(false);
  const [soldPrice, setSoldPrice] = useState("");
  const [uploading, setUploading] = useState(false);
  const [pub, setPub] = useState<{ busy?: boolean; err?: string; preview?: boolean }>({});

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  if (!car) {
    return (
      <div className="editor" role="dialog" aria-modal="true" aria-label="הוספת רכב">
        <div className="editor__backdrop" onClick={onClose} aria-hidden="true" />
        <aside className="editor__panel">
          <header className="editor__head"><h2>הוספת רכב למלאי</h2><button className="icon-btn" onClick={onClose} aria-label="סגירה"><X size={20} /></button></header>
          <NewCar onSaved={onSaved} />
        </aside>
      </div>
    );
  }

  const p = carProfit(car);
  const setTasks = (tasks: PrepTask[]) => onPatch({ tasks });
  const sold = car.status === "sold";

  async function addPhotos(files: FileList | null) {
    if (!files?.length) return;
    setUploading(true);
    const urls = [...car!.photos];
    for (const file of [...files].slice(0, 12 - urls.length)) {
      try {
        const res = await fetch("/api/sell/photo", { method: "POST", headers: { "content-type": "image/jpeg" }, body: await shrink(file) });
        const d = await res.json();
        if (res.ok) urls.push(d.url);
      } catch { /* skip this photo */ }
    }
    setUploading(false);
    onPatch({ photos: urls });
  }

  async function publish(action: "publish" | "unpublish") {
    setPub({ busy: true });
    const res = await dealerFetch("/api/dealer/publish", { carId: car!.id, action });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) return setPub({ err: d.error ?? "הפרסום נכשל" });
    setPub({ preview: !!d.preview });
    onPatch(action === "publish" ? { status: "published", public_id: d.listingId ?? car!.public_id } : { status: "ready", public_id: null });
  }

  const missing = [
    !car.plate && "מספר רישוי",
    car.photos.length < 3 && `לפחות 3 תמונות (יש ${car.photos.length})`,
    !car.target_price && "מחיר מכירה",
    !car.km && "קילומטראז׳",
    !car.city && "עיר",
  ].filter(Boolean) as string[];

  return (
    <div className="editor" role="dialog" aria-modal="true" aria-label={carTitle(car, makeHe)}>
      <div className="editor__backdrop" onClick={onClose} aria-hidden="true" />
      <aside className="editor__panel">
        <header className="editor__head">
          <div>
            <span className={`status-pill status-pill--${car.status}`}>{CAR_STATUS_HE[car.status]}</span>
            <h2>{carTitle(car, makeHe)}</h2>
            {leads > 0 && <Link href="/dealer/leads" className="textlink">📞 {leads} פניות על הרכב</Link>}
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="סגירה"><X size={20} /></button>
        </header>

        {/* Next step */}
        <div className="editor__actions">
          <Link href={`/dealer/inspect?car=${car.id}`} className="btn btn--ghost btn--sm">בדיקת רכב ותיקונים</Link>
          {car.status === "bought" && <button className="btn btn--primary btn--sm" onClick={() => onPatch({ status: "prep" })}>התחלת הכנה</button>}
          {car.status === "prep" && <button className="btn btn--primary btn--sm" onClick={() => onPatch({ status: "ready" })}>✓ הרכב מוכן</button>}
          {car.status === "ready" && <button className="btn btn--ghost btn--sm" onClick={() => onPatch({ status: "prep" })}>חזרה להכנה</button>}
          {car.status === "published" && car.public_id && !dealer.is_demo && <Link href={`/car/${car.public_id}`} target="_blank" className="btn btn--ghost btn--sm">צפייה במודעה</Link>}
          {car.status === "published" && <button className="btn btn--ghost btn--sm" onClick={() => publish("unpublish")} disabled={pub.busy}>הורדת המודעה</button>}
          {!sold && <button className="btn btn--dealer-sold btn--sm" onClick={() => setSelling(true)}>🎉 נמכר!</button>}
          {sold && <button className="btn btn--ghost btn--sm" onClick={() => onPatch({ status: "ready", sold_price: null, sold_at: null })}>ביטול מכירה</button>}
        </div>

        {selling && (
          <form className="editor__sell" onSubmit={async (e) => {
            e.preventDefault();
            const price = n(soldPrice);
            if (!price) return;
            if (car.public_id) await publish("unpublish");
            onPatch({ status: "sold", sold_price: price, sold_at: new Date().toISOString().slice(0, 10) });
            setSelling(false);
          }}>
            <label className="field"><span>בכמה נמכר? (₪)</span><input autoFocus inputMode="numeric" value={soldPrice} onChange={(e) => setSoldPrice(fmt(n(e.target.value)))} /></label>
            <button className="btn btn--primary">שמירה</button>
            {car.public_id && <p className="muted small">המודעה תרד מהאתר אוטומטית.</p>}
          </form>
        )}

        {/* Money */}
        <section className="editor__sec">
          <h3>כסף</h3>
          <div className="field-pair">
            <label className="field"><span>מחיר קנייה (₪)</span><input inputMode="numeric" defaultValue={fmt(car.bought_price)} onBlur={(e) => onPatch({ bought_price: n(e.target.value) })} /></label>
            <label className="field"><span>{sold ? "נמכר ב־ (₪)" : "מחיר מכירה מתוכנן (₪)"}</span>
              {sold ? <input inputMode="numeric" defaultValue={fmt(car.sold_price)} onBlur={(e) => onPatch({ sold_price: n(e.target.value) })} />
                : <input inputMode="numeric" defaultValue={fmt(car.target_price)} onBlur={(e) => onPatch({ target_price: n(e.target.value) })} />}
            </label>
          </div>
          <div className="editor__sum">
            <span>הכנה: <b className="num">{ils(prepCost(car))}</b></span>
            {sold ? <span>רווח בפועל: <b className={`num ${p.actual !== null && p.actual < 0 ? "neg" : "pos"}`}>{p.actual !== null ? ils(p.actual) : "—"}</b>{p.planned !== null && <em> · תוכנן {ils(p.planned)}</em>}</span>
              : <span>רווח צפוי: <b className="num pos">{p.planned !== null ? ils(p.planned) : "—"}</b></span>}
          </div>
          {sold && p.actual !== null && p.planned !== null && (
            <p className="muted small">{p.actual >= p.planned ? "✓ עמדתם ביעד. ככה מתמחרים." : `הרווח יצא ${ils(p.planned - p.actual)} פחות מהתכנון. כדאי לבדוק אם ההכנה עלתה יותר, או שהמחיר ירד במשא ומתן.`}</p>
          )}
        </section>

        {/* Prep tasks */}
        <section className="editor__sec">
          <h3>מה הרכב צריך</h3>
          {car.tasks.length === 0 && <p className="muted small">אין משימות. הוסיפו מה צריך לעשות לפני הפרסום.</p>}
          <ul className="tasks">
            {car.tasks.map((t) => (
              <li key={t.id} className={t.done ? "done" : ""}>
                <label className="check"><input type="checkbox" checked={t.done} onChange={(e) => setTasks(car.tasks.map((x) => (x.id === t.id ? { ...x, done: e.target.checked } : x)))} /> {t.label}</label>
                <input aria-label={`עלות ${t.label}`} inputMode="numeric" defaultValue={fmt(t.cost)} onBlur={(e) => setTasks(car.tasks.map((x) => (x.id === t.id ? { ...x, cost: n(e.target.value) ?? 0 } : x)))} />
                <button className="icon-btn" aria-label={`מחיקת ${t.label}`} onClick={() => setTasks(car.tasks.filter((x) => x.id !== t.id))}><X size={16} /></button>
              </li>
            ))}
          </ul>
          <form className="tasks__add" onSubmit={(e) => {
            e.preventDefault();
            const preset = COST_PRESETS.find((c) => c.key === newTask.key);
            const label = preset?.label ?? newTask.label.trim();
            if (!label) return;
            setTasks([...car.tasks, { id: newTaskId(), key: preset?.key ?? "custom", label, cost: n(newTask.cost) ?? preset?.amount ?? 0, done: false }]);
            setNewTask({ key: "", label: "", cost: "" });
          }}>
            <select aria-label="סוג משימה" value={newTask.key} onChange={(e) => { const pr = COST_PRESETS.find((c) => c.key === e.target.value); setNewTask({ key: e.target.value, label: "", cost: pr ? fmt(pr.amount) : "" }); }}>
              <option value="">משימה אחרת…</option>
              {COST_PRESETS.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
            </select>
            {!newTask.key && <input aria-label="שם המשימה" placeholder="למשל: מגני רפש" value={newTask.label} onChange={(e) => setNewTask({ ...newTask, label: e.target.value })} />}
            <input aria-label="עלות" placeholder="₪" inputMode="numeric" value={newTask.cost} onChange={(e) => setNewTask({ ...newTask, cost: fmt(n(e.target.value)) })} />
            <button className="btn btn--ghost btn--sm">הוספה</button>
          </form>
        </section>

        {/* Details and photos */}
        <section className="editor__sec">
          <h3>פרטים ותמונות</h3>
          <div className="field-pair">
            <label className="field"><span>מספר רישוי</span><input dir="ltr" autoComplete="off" spellCheck={false} defaultValue={car.plate ?? ""} onBlur={(e) => onPatch({ plate: e.target.value.trim() || null })} /></label>
            <label className="field"><span>ק״מ</span><input inputMode="numeric" defaultValue={fmt(car.km)} onBlur={(e) => onPatch({ km: n(e.target.value) })} /></label>
          </div>
          <div className="field-pair">
            <label className="field"><span>יד</span><input inputMode="numeric" defaultValue={car.hand ?? ""} onBlur={(e) => onPatch({ hand: n(e.target.value) })} /></label>
            <label className="field"><span>עיר</span><input defaultValue={car.city ?? ""} onBlur={(e) => onPatch({ city: e.target.value.trim() || null })} /></label>
          </div>
          <label className="field"><span>תיאור למודעה</span><textarea rows={3} defaultValue={car.description ?? ""} onBlur={(e) => onPatch({ description: e.target.value.trim() || null })} placeholder="טסט לשנה, טיפולים במוסך מורשה, שמור…" /></label>
          <div className="photos">
            {car.photos.map((u, i) => (
              <div key={u} className="photos__item">
                <img src={u} alt={`תמונה ${i + 1}`} loading="lazy" decoding="async" width={120} height={90} />
                <button className="icon-btn" aria-label="הסרת תמונה" onClick={() => onPatch({ photos: car.photos.filter((x) => x !== u) })}><X size={14} /></button>
              </div>
            ))}
            {car.photos.length < 12 && (
              <label className="photos__add">{uploading ? "מעלה…" : "+ תמונות"}<input type="file" accept="image/*" multiple hidden onChange={(e) => addPhotos(e.target.files)} /></label>
            )}
          </div>
          <p className="muted small">תמונות טובות הן הכלי הכי חזק להביא קונה לרכב: אור יום, רכב נקי, מכל הצדדים ומבפנים.</p>
          <label className="field"><span>הערות פנימיות</span><textarea rows={2} defaultValue={car.notes ?? ""} onBlur={(e) => onPatch({ notes: e.target.value.trim() || null })} /></label>
        </section>

        {/* Publish (step 5) */}
        {(car.status === "ready" || car.status === "prep") && (
          <section className="editor__sec editor__pub">
            <h3>פרסום באתר</h3>
            {dealer.is_demo && <p className="demo-note">בחשבון הדמיה הפרסום מדומה: הרכב יעבור ל"מפורסם", אבל לא יופיע לקונים באתר.</p>}
            {missing.length > 0 ? (
              <p className="muted small">כדי לפרסם חסר: {missing.join(" · ")}</p>
            ) : (
              <>
                <p className="muted small">המודעה תופיע באתר עם תג "סוחר מאומת", הטלפון של העסק וטופס השארת פרטים. לפני הפרסום נבדוק את מספר הרישוי מול משרד התחבורה.</p>
                <button className="btn btn--primary btn--block" onClick={() => publish("publish")} disabled={pub.busy}>{pub.busy ? "מפרסם…" : `פרסום ב־${ils(car.target_price ?? 0)}`}</button>
              </>
            )}
            {pub.err && <p className="form-msg form-msg--err" role="alert">{pub.err}</p>}
          </section>
        )}
        {pub.preview && <p className="demo-note">✓ פורסם בהדמיה. בחשבון אמיתי הרכב היה עולה עכשיו לאתר.</p>}

        <footer className="editor__foot">
          <button className="textlink textlink--danger" onClick={async () => {
            if (!confirm("למחוק את הרכב מהמלאי?")) return;
            if (car.public_id) await publish("unpublish");
            await supabase()!.from("automoto_dealer_cars").delete().eq("id", car.id);
            onSaved();
          }}>מחיקת הרכב</button>
          {car.listing_id && <Link href={`/car/${car.listing_id}`} className="textlink">המודעה המקורית שממנה קניתם</Link>}
        </footer>
      </aside>
    </div>
  );
}
