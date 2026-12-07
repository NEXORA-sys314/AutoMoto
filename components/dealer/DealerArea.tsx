"use client";
import DealerGate, { DealerNav } from "./DealerGate";
import DealHunt from "./DealHunt";
import FlipCalculator, { MarketOverview, type MarketView } from "./FlipCalculator";
import Tracked from "./Tracked";
import Business from "./Business";
import Inventory from "./Inventory";
import Leads from "./Leads";
import AgentChat from "./agent/AgentChat";
import AgentBubble from "./agent/AgentBubble";
import PublishCenter from "./PublishCenter";
import Inspection from "./Inspection";
import AddDeal from "./AddDeal";

type Props =
  | { view: "hunt"; index: Record<string, string[]> }
  | { view: "calculator"; index: Record<string, string[]>; listingId?: string; market?: MarketView }
  | { view: "market"; market: MarketView }
  | { view: "tracked" }
  | { view: "business" }
  | { view: "inventory" }
  | { view: "leads"; carId?: string }
  | { view: "agent" }
  | { view: "inspect"; carId?: string }
  | { view: "publish"; carId?: string }
  | { view: "add"; index: Record<string, string[]> };

export default function DealerArea(props: Props) {
  return (
    <DealerGate>
      {(dealer) => (
        <main id="main" tabIndex={-1}>
          <DealerNav dealer={dealer} />
          {props.view === "hunt" && <DealHunt index={props.index} compact demo={!!dealer.is_demo} />}
          {props.view === "inventory" && <Inventory dealer={dealer} />}
          {props.view === "tracked" && <Tracked dealer={dealer} />}
          {props.view === "business" && <Business dealer={dealer} />}
          {props.view === "market" && (
            <>
              <div className="hunt__bar"><div>
                <h1>סקירת שוק</h1>
                <p className="muted">מחירים מבוקשים מול שווי השוק, והיצרנים עם ההזדמנויות הטובות ביותר כרגע. המחירים הם מחירים מבוקשים במודעות, לא מחירי מכירה בפועל.</p>
              </div></div>
              <MarketOverview m={props.market} />
            </>
          )}
          {props.view === "leads" && <Leads dealer={dealer} carId={props.carId} />}
          {props.view === "agent" && (
            <>
              <div className="hunt__bar"><div>
                <h1>העוזר האישי</h1>
                <p className="muted">שואלים במילים שלכם: עסקאות, ניתוח רכב, מלאי ומצב העסק. כל שינוי מחכה לאישור שלכם, והמספרים מחושבים במערכת, לא בניחוש.</p>
              </div></div>
              <AgentChat demo={!!dealer.is_demo} full />
            </>
          )}
          {props.view === "inspect" && <Inspection dealer={dealer} carId={props.carId} />}
          {props.view === "publish" && <PublishCenter dealer={dealer} carId={props.carId} />}
          {props.view === "add" && <AddDeal dealer={dealer} index={props.index} />}
          {props.view !== "agent" && <AgentBubble demo={!!dealer.is_demo} />}
          {props.view === "calculator" && (
            <>
              <div className="hunt__bar"><div>
                <h1>מחשבון ושווי שוק</h1>
                <p className="muted">שווי השוק של הרכב, וכמה לשלם עליו: מהמחיר הנמוך הסביר בשוק ועד המקסימום שמשאיר לכם את הרווח שאתם רוצים.</p>
              </div></div>
              <FlipCalculator key={props.listingId ?? "manual"} index={props.index} listingId={props.listingId} market={props.market} />
            </>
          )}
        </main>
      )}
    </DealerGate>
  );
}
