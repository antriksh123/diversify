import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

let cachedClient: SupabaseClient | null = null;

/**
 * Returns a browser-safe Supabase client using ONLY the public anon key.
 * Returns null gracefully when env vars are not yet configured (beta/local preview).
 *
 * Security rule: NEVER import or expose SUPABASE_SERVICE_ROLE_KEY, GEMINI_API_KEY,
 * CURRENTS_API_KEY, INDIAN_API_KEY, or TWELVE_DATA_API_KEY in client code.
 */
export function getSupabaseBrowserClient(): SupabaseClient | null {
  if (!supabaseUrl || !supabaseAnonKey) return null;
  if (!cachedClient) {
    cachedClient = createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
      },
    });
  }
  return cachedClient;
}

export function isSupabaseConfigured(): boolean {
  return Boolean(supabaseUrl && supabaseAnonKey);
}
