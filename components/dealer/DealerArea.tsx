"use client";
import DealerGate, { DealerNav } from "./DealerGate";
import DealHunt from "./DealHunt";
import FlipCalculator from "./FlipCalculator";

type Props =
  | { view: "hunt"; makes: string[] }
  | { view: "calculator"; index: Record<string, string[]>; listingId?: string };

export default function DealerArea(props: Props) {
  return (
    <DealerGate>
      {(dealer) => (
        <>
          <DealerNav dealer={dealer} />
          {props.view === "hunt" ? <DealHunt makes={props.makes} /> : (
            <>
              <div className="hunt__bar"><div>
                <h1>מחשבון עסקה</h1>
                <p className="muted">הרווח נקבע כבר בקנייה: מחיר מכירה צפוי, פחות עלויות ההכנה, פחות הרווח שאתם רוצים = המחיר המקסימלי לשלם.</p>
              </div></div>
              <FlipCalculator key={props.listingId ?? "manual"} index={props.index} listingId={props.listingId} />
            </>
          )}
        </>
      )}
    </DealerGate>
  );
}
