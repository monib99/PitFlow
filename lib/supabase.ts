"use client";

/*
  Connection to PitFlow's Supabase project.
  The URL and publishable key are meant to be public: they only allow what the
  database's row level security rules allow for the signed-in user.
*/

import { createClient, SupabaseClient } from "@supabase/supabase-js";

export const SUPABASE_URL = "https://uymzebtopofgjotmelko.supabase.co";
export const SUPABASE_KEY = "sb_publishable_cpjwC9HZnVKJ9f4meiUeoA_H7uCVDA8";

/** The click-through preview runs without a database or logins. */
export const DEMO_MODE = process.env.NEXT_PUBLIC_PF_DEMO === "1";

let client: SupabaseClient | null = null;
export function supabase(): SupabaseClient {
  if (!client) client = createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: true, autoRefreshToken: true } });
  return client;
}
