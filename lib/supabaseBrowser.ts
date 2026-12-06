"use client";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let client: SupabaseClient | null = null;

/** Browser Supabase client for accounts (sign-up, log-in, session). Null when not configured. */
export function supabase(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return null;
  client ??= createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: "automoto-auth" } });
  return client;
}

export type Role = "buyer" | "dealer";
export interface Account { id: string; email: string; name: string; role: Role; businessName?: string; phone?: string; demo?: boolean }
