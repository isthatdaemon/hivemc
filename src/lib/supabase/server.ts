import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { assertPublicSupabaseEnv, isSupabaseConfigured } from "@/lib/env";

export async function createSupabaseServerClient() {
  if (!isSupabaseConfigured()) return null;
  const { supabaseUrl, supabasePublishableKey } = assertPublicSupabaseEnv();
  const cookieStore = await cookies();

  return createServerClient(supabaseUrl, supabasePublishableKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options)
          );
        } catch {
          // Called from a Server Component where cookies cannot be mutated directly;
          // session refresh is handled by src/middleware.ts.
        }
      },
    },
  });
}
