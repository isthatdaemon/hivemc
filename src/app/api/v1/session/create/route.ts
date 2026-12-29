import { z } from "zod";
import { apiSuccess, apiError } from "@/lib/api/response";
import { requireLauncherAuth } from "@/lib/launcher/auth-guard";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getClientIp } from "@/lib/security/rate-limit";
import {
  GAME_SESSION_TTL_SECONDS,
  generateOpaqueToken,
  hashToken,
} from "@/lib/launcher/tokens";

const CreateSessionSchema = z.object({
  serverId: z.string().min(2).max(64),
});

export async function POST(request: Request) {
  const auth = await requireLauncherAuth(request);
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  const parsed = CreateSessionSchema.safeParse(body);
  if (!parsed.success) {
    return apiError("VALIDATION_ERROR", "serverId is required.", 400);
  }

  const admin = createSupabaseAdminClient();
  const joinToken = generateOpaqueToken(32);
  const joinTokenHash = hashToken(joinToken);
  const expiresAt = new Date(Date.now() + GAME_SESSION_TTL_SECONDS * 1000).toISOString();

  const { data: session, error } = await admin
    .from("game_sessions")
    .insert({
      user_id: auth.claims.sub,
      player_uuid: auth.claims.player_uuid,
      launcher_session_id: auth.claims.sid,
      session_token_hash: joinTokenHash,
      server_id: parsed.data.serverId,
      ip_address: getClientIp(request),
      expires_at: expiresAt,
    })
    .select("id")
    .single();

  if (error || !session) {
    return apiError("GAME_SESSION_FAILED", "Could not create game join session.", 500);
  }

  return apiSuccess({
    sessionId: session.id,
    joinToken,
    playerUuid: auth.claims.player_uuid,
    username: auth.profile.username,
    serverId: parsed.data.serverId,
    expiresAt,
    expiresIn: GAME_SESSION_TTL_SECONDS,
  });
}
