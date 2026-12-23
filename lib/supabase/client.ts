/**
 * Client Supabase navigateur (singleton). Désactivé (null) si les variables publiques ne sont pas définies :
 * l'application fonctionne alors entièrement en local, comme avant la phase 5.
 *
 * NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY : clés PUBLIQUES (la sécurité repose sur la RLS).
 * Ne jamais mettre la clé service_role côté client.
 */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// Références littérales : Next.js les remplace à la compilation.
const URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

let client: SupabaseClient | null | undefined;

export function isSupabaseConfigured(): boolean {
  return Boolean(URL && ANON_KEY);
}

export function getSupabase(): SupabaseClient | null {
  if (client !== undefined) return client;
  client =
    URL && ANON_KEY && typeof window !== "undefined"
      ? createClient(URL, ANON_KEY, {
          auth: { flowType: "pkce", persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
        })
      : null;
  return client;
}
