import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { GAME_SESSION_TTL_SECONDS, hashToken, verifyLauncherAccessToken } from "@/lib/launcher/tokens";
import { stripDashes, yggError } from "@/lib/yggdrasil/helpers";
import { getClientIp } from "@/lib/security/rate-limit";

/**
 * Yggdrasil sessionserver/join — called by the Minecraft client via authlib-injector.
 * Supports BOTH:
 *  - Hive launcher short-lived access JWT
 *  - Hive single-use joinToken from POST /api/v1/session/create
 */
export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      accessToken?: string;
      selectedProfile?: string;
      serverId?: string;
    };

    const accessToken = body.accessToken?.trim();
    const selectedProfile = body.selectedProfile?.trim();
    const serverId = body.serverId?.trim();

    if (!accessToken || !selectedProfile || !serverId) {
      return yggError(403, "ForbiddenOperationException", "Missing accessToken, selectedProfile, or serverId.");
    }

    const admin = createSupabaseAdminClient();
    const ip = getClientIp(request);
    let userId: string | null = null;
    let playerUuid: string | null = null;
    let launcherSessionId: string | null = null;

    // 1. Check if token is a Hive launcher JWT
    const jwtClaims = await verifyLauncherAccessToken(accessToken);
    if (jwtClaims) {
      userId = jwtClaims.sub;
      playerUuid = jwtClaims.player_uuid;
      launcherSessionId = jwtClaims.sid;
    } else {
      // 2. Fallback: check if token is a valid game_sessions joinToken created by the launcher
      const tokenHash = hashToken(accessToken);
      const { data: existingSession } = await admin
        .from("game_sessions")
        .select("id, user_id, player_uuid, launcher_session_id, expires_at, revoked_at")
        .eq("session_token_hash", tokenHash)
        .single();

      if (
        existingSession &&
        !existingSession.revoked_at &&
        new Date(existingSession.expires_at).getTime() > Date.now()
      ) {
        userId = existingSession.user_id;
        playerUuid = existingSession.player_uuid;
        launcherSessionId = existingSession.launcher_session_id;
      }
    }

    if (!userId || !playerUuid) {
      return yggError(403, "ForbiddenOperationException", "Invalid or expired session token.");
    }

    // Ensure client UUID matches permanent Hive player_uuid
    if (stripDashes(playerUuid) !== stripDashes(selectedProfile)) {
      return yggError(403, "ForbiddenOperationException", "Profile UUID mismatch.");
    }

    const { data: isBanned } = await admin.rpc("has_active_punishment", { p_user_id: userId });
    if (isBanned) {
      return yggError(403, "ForbiddenOperationException", "Your account is currently banned.");
    }

    // Record Yggdrasil serverId handshake inside game_sessions (consumed by /hasJoined)
    const joinHash = hashToken(`ygg:${serverId}`);
    const expiresAt = new Date(Date.now() + GAME_SESSION_TTL_SECONDS * 1000).toISOString();

    await admin.from("game_sessions").insert({
      user_id: userId,
      player_uuid: playerUuid,
      launcher_session_id: launcherSessionId,
      session_token_hash: joinHash,
      server_id: serverId,
      ip_address: ip,
      expires_at: expiresAt,
    });

    return new NextResponse(null, { status: 204 });
  } catch (err) {
    console.error("[/api/yggdrasil/sessionserver/join]", err);
    return yggError(500, "InternalServerError", "Session join failed.");
  }
}
