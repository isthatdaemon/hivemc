/**
 * Validated environment configuration for Hive Modded MC.
 * Supports safe detection of whether Supabase credentials are configured
 * so local UI previews never crash before .env.local is populated.
 */

export function getPublicEnv() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || "";
  const supabasePublishableKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() || "";
  const siteUrl =
    process.env.NEXT_PUBLIC_SITE_URL?.trim() || "http://localhost:3000";

  return {
    supabaseUrl,
    supabasePublishableKey,
    siteUrl,
    isSupabaseConfigured: Boolean(supabaseUrl && supabasePublishableKey),
  };
}

export function isSupabaseConfigured(): boolean {
  return getPublicEnv().isSupabaseConfigured;
}

export function assertPublicSupabaseEnv() {
  const { supabaseUrl, supabasePublishableKey } = getPublicEnv();
  if (!supabaseUrl || !supabasePublishableKey) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY in environment."
    );
  }
  return { supabaseUrl, supabasePublishableKey };
}

export function assertServerSupabaseEnv() {
  const { supabaseUrl } = assertPublicSupabaseEnv();
  const secretKey = process.env.SUPABASE_SECRET_KEY?.trim() || "";
  if (!secretKey) {
    throw new Error("Missing SUPABASE_SECRET_KEY in server environment.");
  }
  return { supabaseUrl, secretKey };
}

export function getLauncherSigningKeys() {
  const privateKey = (process.env.LAUNCHER_SIGNING_PRIVATE_KEY || "").replace(
    /\\n/g,
    "\n"
  );
  const publicKey = (process.env.LAUNCHER_SIGNING_PUBLIC_KEY || "").replace(
    /\\n/g,
    "\n"
  );
  return {
    privateKey: privateKey.trim() || null,
    publicKey: publicKey.trim() || null,
    isConfigured: Boolean(privateKey.trim() && publicKey.trim()),
  };
}
