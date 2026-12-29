import { getBearerToken, apiError } from "@/lib/api/response";
import { verifyLauncherAccessToken, type LauncherAccessClaims } from "@/lib/launcher/tokens";
import { isSupabaseConfigured } from "@/lib/env";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export async function requireLauncherAuth(request: Request): Promise<
  | { ok: true; claims: LauncherAccessClaims; profile: Record<string, unknown> }
  | { ok: false; response: Response }
> {
  const token = getBearerToken(request);
  if (!token) {
    return { ok: false, response: apiError("MISSING_TOKEN", "Authorization Bearer token is required.", 401) };
  }

  const claims = await verifyLauncherAccessToken(token);
  if (!claims) {
    return { ok: false, response: apiError("INVALID_TOKEN", "Access token is invalid or expired.", 401) };
  }

  if (!isSupabaseConfigured()) {
    return { ok: false, response: apiError("BACKEND_NOT_CONFIGURED", "Supabase credentials are not configured.", 503) };
  }

  const admin = createSupabaseAdminClient();

  // Verify session is not revoked or expired
  const { data: session } = await admin
    .from("launcher_sessions")
    .select("id, revoked_at, expires_at")
    .eq("id", claims.sid)
    .eq("user_id", claims.sub)
    .single();

  if (!session || session.revoked_at || new Date(session.expires_at).getTime() <= Date.now()) {
    return { ok: false, response: apiError("SESSION_REVOKED", "Launcher session has been revoked or expired.", 401) };
  }

  // Verify account is active and not banned
  const { data: profile } = await admin
    .from("profiles")
    .select("*")
    .eq("id", claims.sub)
    .single();

  if (!profile) {
    return { ok: false, response: apiError("PROFILE_NOT_FOUND", "Player profile not found.", 404) };
  }

  if (profile.account_status !== "active") {
    return { ok: false, response: apiError("ACCOUNT_RESTRICTED", `Account is ${profile.account_status}.`, 403) };
  }

  const { data: isBanned } = await admin.rpc("has_active_punishment", { p_user_id: claims.sub });
  if (isBanned) {
    return { ok: false, response: apiError("PLAYER_BANNED", "Player has an active ban or suspension.", 403) };
  }

  return { ok: true, claims, profile };
}
