"use client";
import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabaseBrowser";
import { useAccount } from "../useAccount";

export interface Dealer {
  business_name: string; business_id: string; contact_name: string; phone: string; city: string;
  status: "pending" | "approved" | "rejected"; note?: string | null; is_demo?: boolean;
}

/** The signed-in user's dealer record from the database (undefined while loading, null if none). */
export function useDealer() {
  const { account, signOut } = useAccount();
  const [dealer, setDealer] = useState<Dealer | null | undefined>(undefined);

  const refresh = useCallback(async () => {
    const sb = supabase();
    if (!sb) return setDealer(null);
    const { data, error } = await sb.rpc("automoto_dealer_me");
    setDealer(error ? null : ((data as Dealer | null) ?? null));
  }, []);

  useEffect(() => {
    if (account === undefined) return;
    if (!account) { setDealer(null); return; }
    refresh();
  }, [account, refresh]);

  return { account, dealer: account === undefined ? undefined : dealer, refresh, signOut };
}

/** fetch() to a dealer API with the user's access token. */
export async function dealerFetch(path: string, body: unknown): Promise<Response> {
  const { data } = (await supabase()?.auth.getSession()) ?? { data: { session: null } };
  return fetch(path, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${data.session?.access_token ?? ""}` },
    body: JSON.stringify(body),
  });
}
