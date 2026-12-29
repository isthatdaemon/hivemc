import { z } from "zod";
import { apiSuccess, apiError } from "@/lib/api/response";
import { isSupabaseConfigured } from "@/lib/env";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { hashToken } from "@/lib/launcher/tokens";

const VerifySchema = z.object({
  joinToken: z.string().min(20).max(200),
  serverId: z.string().min(2).max(64),
});

/**
 * Server-side verification endpoint consumed by the Hive Modded MC Minecraft server plugin.
 * Single-use verification: marks verified_at and re-checks active bans/suspensions.
 */
export async function POST(request: Request) {
  if (!isSupabaseConfigured()) {
    return apiError("BACKEND_NOT_CONFIGURED", "Supabase credentials are not configured.", 503);
  }

  // Optional shared server secret check for privileged server-to-server verification
  const expectedKey = process.env.SUPABASE_SECRET_KEY;
  const suppliedKey = request.headers.get("x-server-key");
  if (expectedKey && suppliedKey !== expectedKey) {
    return apiError("UNAUTHORIZED_SERVER", "Invalid server verification key.", 401);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  const parsed = VerifySchema.safeParse(body);
  if (!parsed.success) {
    return apiError("VALIDATION_ERROR", "joinToken and serverId are required.", 400);
  }

  const admin = createSupabaseAdminClient();
  const tokenHash = hashToken(parsed.data.joinToken);

  const { data: session } = await admin
    .from("game_sessions")
    .select("*")
    .eq("session_token_hash", tokenHash)
    .eq("server_id", parsed.data.serverId)
    .single();

  if (!session) {
    return apiError("INVALID_SESSION", "Game session token not found.", 401);
  }
  if (session.revoked_at) {
    return apiError("SESSION_REVOKED", "Game session was revoked.", 401);
  }
  if (session.verified_at) {
    return apiError("SESSION_ALREADY_USED", "Game session token has already been consumed.", 409);
  }
  if (new Date(session.expires_at).getTime() <= Date.now()) {
    return apiError("SESSION_EXPIRED", "Game session token has expired.", 401);
  }

  const { data: isBanned } = await admin.rpc("has_active_punishment", { p_user_id: session.user_id });
  if (isBanned) {
    return apiError("PLAYER_BANNED", "Player is banned or suspended.", 403);
  }

  const { data: profile } = await admin
    .from("profiles")
    .select("player_uuid, username, account_status, role, active_skin_id, active_cape_id")
    .eq("id", session.user_id)
    .single();

  if (!profile || profile.account_status !== "active") {
    return apiError("ACCOUNT_RESTRICTED", "Account is not active.", 403);
  }

  await admin
    .from("game_sessions")
    .update({ verified_at: new Date().toISOString() })
    .eq("id", session.id);

  return apiSuccess({
    verified: true,
    playerUuid: profile.player_uuid,
    username: profile.username,
    role: profile.role,
    activeSkinId: profile.active_skin_id,
    activeCapeId: profile.active_cape_id,
  });
}
