"use client";
import { useState } from "react";
import { supabase } from "@/lib/supabaseBrowser";
import { validBusinessId, validPhoneNumber } from "@/lib/ids";
import type { Dealer } from "./useDealer";

/** Business details for dealer verification. Used by signed-in users who are not dealers yet, or after a rejection. */
export default function DealerApply({ initial, onDone }: { initial?: Partial<Dealer> & { contact_name?: string }; onDone: () => void }) {
  const [f, setF] = useState({
    business: initial?.business_name ?? "", businessId: initial?.business_id ?? "", name: initial?.contact_name ?? "",
    phone: initial?.phone ?? "", city: initial?.city ?? "",
  });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (p: Partial<typeof f>) => setF({ ...f, ...p });
  const [demo, setDemo] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!validBusinessId(f.businessId)) return setErr("מספר העוסק / ח.פ. לא תקין (9 ספרות)");
    if (!validPhoneNumber(f.phone)) return setErr("מספר הטלפון לא תקין");
    setBusy(true); setErr("");
    const { error } = await supabase()!.rpc("automoto_dealer_apply", {
      p_business_name: f.business, p_business_id: f.businessId, p_contact_name: f.name, p_phone: f.phone, p_city: f.city, p_demo: demo,
    });
    setBusy(false);
    if (error) return setErr("השליחה נכשלה. בדקו את הפרטים ונסו שוב.");
    onDone();
  }

  return (
    <form className="account-box dealer-apply" onSubmit={submit}>
      <h2>פרטי העסק לאימות</h2>
      <p className="muted">אנחנו מאמתים כל סוחר לפני שהכלים נפתחים, כדי לשמור על שוק נקי ובטוח. האישור לוקח בדרך כלל עד יום עסקים.</p>
      <div className="demo-box">
        {demo ? <p>✓ מולאו פרטי הדמיה. החשבון ייפתח מיד ויסומן "הדמיה".</p>
          : <><p>רק רוצים לראות איך זה עובד?</p><button type="button" className="btn btn--ghost btn--sm" onClick={() => { setDemo(true); setF({ business: "מגרש הדגמה", businessId: "000000018", name: f.name || "סוחר לדוגמה", phone: "050-1234567", city: "תל אביב" }); }}>מילוי פרטי הדמיה</button></>}
      </div>
      <label className="field"><span>שם העסק / המגרש *</span><input required value={f.business} onChange={(e) => set({ business: e.target.value })} autoComplete="organization" /></label>
      <div className="field-pair">
        <label className="field"><span>מספר עוסק / ח.פ. *</span><input required inputMode="numeric" dir="ltr" value={f.businessId} onChange={(e) => set({ businessId: e.target.value })} placeholder="9 ספרות" /></label>
        <label className="field"><span>שם איש הקשר *</span><input required value={f.name} onChange={(e) => set({ name: e.target.value })} autoComplete="name" /></label>
      </div>
      <div className="field-pair">
        <label className="field"><span>טלפון *</span><input required type="tel" dir="ltr" value={f.phone} onChange={(e) => set({ phone: e.target.value })} autoComplete="tel" /></label>
        <label className="field"><span>עיר *</span><input required value={f.city} onChange={(e) => set({ city: e.target.value })} /></label>
      </div>
      {err && <p className="form-msg form-msg--err" role="alert">{err}</p>}
      <button className="btn btn--primary" disabled={busy}>{busy ? "שולח…" : demo ? "פתיחת חשבון הדמיה" : "שליחה לאימות"}</button>
    </form>
  );
}
