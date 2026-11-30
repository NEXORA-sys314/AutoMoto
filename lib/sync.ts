/**
 * Cross-device sync for personal imports, backed by Supabase.
 * The database only exposes two RPC functions (automoto_get / automoto_put)
 * keyed by a long random sync code; it stores a SHA-256 hash of the code.
 */
const URL_ = process.env.SUPABASE_URL;
const KEY = process.env.SUPABASE_PUBLISHABLE_KEY;

export const syncEnabled = () => Boolean(URL_ && KEY);
export const isValidCode = (c: unknown): c is string => typeof c === "string" && /^[A-Za-z0-9]{20,64}$/.test(c);

export async function rpc<T>(fn: string, args: Record<string, unknown>): Promise<T> {
  const res = await fetch(`${URL_}/rest/v1/rpc/${fn}`, {
    method: "POST",
    headers: { apikey: KEY!, "content-type": "application/json" },
    body: JSON.stringify(args),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Supabase ${fn} failed: ${res.status} ${(await res.text()).slice(0, 200)}`);
  const body = await res.text();
  return (body ? JSON.parse(body) : null) as T;
}

export async function loadCollection(code: string): Promise<{ listings: unknown[]; updatedAt: string | null }> {
  const r = await rpc<{ listings: unknown[]; updated_at: string | null }>("automoto_get", { p_code: code });
  return { listings: Array.isArray(r.listings) ? r.listings : [], updatedAt: r.updated_at };
}

export async function saveCollection(code: string, listings: unknown[]): Promise<string> {
  return rpc<string>("automoto_put", { p_code: code, p_listings: listings });
}
