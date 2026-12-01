/**
 * Server-side dealer check. The browser sends the user's Supabase access token;
 * the database returns that user's own dealer record (automoto_dealer_me, RLS by auth.uid()).
 * A role in user_metadata is never trusted: only an approved row counts.
 */
export interface DealerRecord {
  user_id: string; business_name: string; business_id: string; contact_name: string; phone: string; city: string;
  status: "pending" | "approved" | "rejected"; note?: string | null; created_at: string; is_demo?: boolean;
}

export async function dealerFromToken(token: string | null | undefined): Promise<DealerRecord | null> {
  const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!token || !url || !key || token.length > 4000) return null;
  const res = await fetch(`${url}/rest/v1/rpc/automoto_dealer_me`, {
    method: "POST",
    headers: { apikey: key, authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: "{}",
    cache: "no-store",
  });
  if (!res.ok) return null;
  const text = await res.text();
  return text && text !== "null" ? (JSON.parse(text) as DealerRecord) : null;
}

export const bearer = (req: Request) => req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? null;

/** Returns the approved dealer, or null. */
export async function approvedDealer(req: Request): Promise<DealerRecord | null> {
  const d = await dealerFromToken(bearer(req));
  return d?.status === "approved" ? d : null;
}
