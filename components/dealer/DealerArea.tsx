"use client";
import DealerGate, { DealerNav } from "./DealerGate";
import DealHunt from "./DealHunt";
import FlipCalculator from "./FlipCalculator";
import Inventory from "./Inventory";
import Leads from "./Leads";

type Props =
  | { view: "hunt"; makes: string[] }
  | { view: "calculator"; index: Record<string, string[]>; listingId?: string }
  | { view: "inventory" }
  | { view: "leads" };

export default function DealerArea(props: Props) {
  return (
    <DealerGate>
      {(dealer) => (
        <>
          <DealerNav dealer={dealer} />
          {props.view === "hunt" && <DealHunt makes={props.makes} />}
          {props.view === "inventory" && <Inventory dealer={dealer} />}
          {props.view === "leads" && <Leads dealer={dealer} />}
          {props.view === "calculator" && (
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
