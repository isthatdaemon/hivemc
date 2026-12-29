import { createClient } from "@supabase/supabase-js";
import { assertServerSupabaseEnv } from "@/lib/env";

/**
 * Privileged Supabase admin client using SUPABASE_SECRET_KEY.
 * STRICTLY SERVER-ONLY — never import this file in Client Components.
 */
export function createSupabaseAdminClient() {
  if (typeof window !== "undefined") {
    throw new Error("SECURITY VIOLATION: Admin client cannot be used in the browser.");
  }
  const { supabaseUrl, secretKey } = assertServerSupabaseEnv();
  return createClient(supabaseUrl, secretKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}
