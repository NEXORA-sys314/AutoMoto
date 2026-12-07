"use client";
import { SELL_CONF_HE, SELL_WEIGHTS, sellScore, type SellInput } from "@/lib/sellability";

const fmtDate = (iso?: string | null) => (iso ? new Date(iso).toLocaleDateString("he-IL", { day: "numeric", month: "numeric" }) : "");

/**
 * The sellability index with its explanation: a compact badge that opens the breakdown (factors,
 * sources, confidence, and the time-to-sell range only when there is enough history).
 */
export default function SellIndex({ input, sample = false, open = false }: { input: SellInput; sample?: boolean; open?: boolean }) {
  const s = sellScore(input);
  return (
    <details className={`sell sell--${s.level}`} open={open}>
      <summary title="מדד סחירות: לחצו לפירוט">
        <span className="sell__ring" style={{ ["--v" as string]: s.score }} aria-hidden><b className="num">{s.score}</b></span>
        <span className="sell__label">{s.label}</span>
      </summary>
      <div className="sell__body">
        <p className="sell__what">מדד הסחירות (0–100) מעריך כמה קל ומהר יהיה למכור את הרכב <b>ביחס לרכבים דומים</b>. הוא לא מודד את הרווח מהעסקה ולא מבטיח מכירה.</p>
        <ul className="sell__factors">
          {s.factors.map((f) => (
            <li key={f.key}>
              <span className="sell__fname">{f.label} <em>({Math.round(SELL_WEIGHTS[f.key] * 100)}%)</em></span>
              <span className="sell__bar" aria-hidden><i style={{ width: `${f.score}%` }} /></span>
              <b className="num">{f.score}</b>
              <small>{f.detail}</small>
            </li>
          ))}
        </ul>
        <p className="sell__meta">
          <span>{SELL_CONF_HE[s.confidence]} · מבוסס על {s.basis} רכבים דומים</span>
          <span>{s.timeToSell ? <>זמן מכירה משוער: <b className="num">{s.timeToSell.low}–{s.timeToSell.high} ימים</b></> : `זמן מכירה משוער: אין עדיין מספיק היסטוריה${input.history?.since ? ` (הנתונים נאספים מ־${fmtDate(input.history.since)})` : ""}`}</span>
        </p>
        <p className="sell__src">מקור: מודעות פעילות במאגר ומודעות דומות שירדו ב־14 הימים האחרונים. המשקלות הם גרסה ראשונית ויכוילו מול נתונים אמיתיים.{sample ? " מודעה לדוגמה: להמחשה בלבד." : ""}</p>
      </div>
    </details>
  );
}
