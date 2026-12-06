"use client";
import { useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { supabase, type Account } from "@/lib/supabaseBrowser";

const toAccount = (u: User | null | undefined): Account | null => u ? ({
  id: u.id, email: u.email ?? "",
  name: (u.user_metadata?.full_name as string) || (u.email ?? "").split("@")[0],
  role: u.user_metadata?.role === "dealer" ? "dealer" : "buyer",
  businessName: u.user_metadata?.business_name as string | undefined,
  phone: u.user_metadata?.phone as string | undefined,
  // Demo accounts are opened with made-up details and a demo-…@example.com address.
  demo: u.user_metadata?.demo === true || /^demo-[a-z0-9]+@example\.com$/.test(u.email ?? ""),
}) : null;

/** The signed-in account (null when signed out; undefined while loading). */
export function useAccount() {
  const [account, setAccount] = useState<Account | null | undefined>(undefined);
  useEffect(() => {
    const sb = supabase();
    if (!sb) { setAccount(null); return; }
    sb.auth.getSession().then(({ data }) => setAccount(toAccount(data.session?.user)));
    const { data } = sb.auth.onAuthStateChange((_e, session) => setAccount(toAccount(session?.user)));
    return () => data.subscription.unsubscribe();
  }, []);
  const signOut = async () => { await supabase()?.auth.signOut(); setAccount(null); };
  return { account, signOut };
}
