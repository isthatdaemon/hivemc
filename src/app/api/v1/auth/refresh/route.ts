import { z } from "zod";
import { apiSuccess, apiError } from "@/lib/api/response";
import { isSupabaseConfigured } from "@/lib/env";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import {
  generateOpaqueToken,
  hashToken,
  REFRESH_TOKEN_TTL_DAYS,
  signLauncherAccessToken,
} from "@/lib/launcher/tokens";

const RefreshSchema = z.object({
  refreshToken: z.string().min(20).max(200),
});

export async function POST(request: Request) {
  const ip = getClientIp(request);
  if (!checkRateLimit(`launcher-refresh:${ip}`, 20, 60_000).allowed) {
    return apiError("RATE_LIMITED", "Too many refresh requests.", 429);
  }
  if (!isSupabaseConfigured()) {
    return apiError("BACKEND_NOT_CONFIGURED", "Supabase credentials are not configured.", 503);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  const parsed = RefreshSchema.safeParse(body);
  if (!parsed.success) {
    return apiError("VALIDATION_ERROR", "Valid refreshToken is required.", 400);
  }

  const admin = createSupabaseAdminClient();
  const oldHash = hashToken(parsed.data.refreshToken);

  const { data: session } = await admin
    .from("launcher_sessions")
    .select("id, user_id, player_uuid, expires_at, revoked_at")
    .eq("refresh_token_hash", oldHash)
    .single();

  if (!session || session.revoked_at || new Date(session.expires_at).getTime() <= Date.now()) {
    return apiError("INVALID_REFRESH_TOKEN", "Refresh token is invalid, expired, or revoked.", 401);
  }

  const { data: profile } = await admin
    .from("profiles")
    .select("id, player_uuid, username, account_status")
    .eq("id", session.user_id)
    .single();

  if (!profile || profile.account_status !== "active") {
    return apiError("ACCOUNT_RESTRICTED", "Account is unavailable.", 403);
  }

  // Rotate refresh token on every refresh
  const newRefreshToken = generateOpaqueToken(32);
  const newHash = hashToken(newRefreshToken);
  const newExpiresAt = new Date(Date.now() + REFRESH_TOKEN_TTL_DAYS * 86_400_000).toISOString();

  await admin
    .from("launcher_sessions")
    .update({
      refresh_token_hash: newHash,
      expires_at: newExpiresAt,
      last_used_at: new Date().toISOString(),
    })
    .eq("id", session.id);

  const { token: accessToken, expiresIn } = await signLauncherAccessToken({
    sub: profile.id,
    player_uuid: profile.player_uuid,
    username: profile.username,
    sid: session.id,
  });

  return apiSuccess({
    accessToken,
    tokenType: "Bearer",
    expiresIn,
    refreshToken: newRefreshToken,
    refreshExpiresAt: newExpiresAt,
    player: {
      id: profile.id,
      playerUuid: profile.player_uuid,
      username: profile.username,
    },
  });
}
