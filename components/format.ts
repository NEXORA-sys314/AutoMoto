export const ils = (n: number) => `₪${Math.round(n).toLocaleString("en-US")}`;
export const km = (n: number) => `${n.toLocaleString("en-US")} km`;
export const SOURCE_LABEL: Record<string, string> = {
  yad2: "Yad2", facebook: "Marketplace", whatsapp: "WhatsApp", manual: "Added by you", demo: "Demo",
};
export const DEAL_LABEL: Record<string, string> = { great: "Great deal", good: "Good deal", fair: "Fair price", high: "Above market" };
