import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { hashToken } from "@/lib/launcher/tokens";
import { buildYggdrasilProfileByUserId } from "@/lib/yggdrasil/helpers";

/**
 * Yggdrasil sessionserver/hasJoined — called by the Youer Minecraft server (via authlib-injector)
 * during online-mode=true login handshake.
 * Returns 200 + signed profile (UUID, username, skin, cape) or 204 No Content if unauthorized.
 */
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const username = searchParams.get("username")?.trim();
    const serverId = searchParams.get("serverId")?.trim();

    if (!username || !serverId) {
      return new NextResponse(null, { status: 204 });
    }

    const admin = createSupabaseAdminClient();
    const joinHash = hashToken(`ygg:${serverId}`);

    const { data: session } = await admin
      .from("game_sessions")
      .select("id, user_id, player_uuid, expires_at, revoked_at, verified_at")
      .eq("session_token_hash", joinHash)
      .eq("server_id", serverId)
      .order("created_at", { ascending: false })
      .limit(1)
      .single();

    if (
      !session ||
      session.revoked_at ||
      session.verified_at ||
      new Date(session.expires_at).getTime() <= Date.now()
    ) {
      return new NextResponse(null, { status: 204 });
    }

    const { data: profile } = await admin
      .from("profiles")
      .select("id, username, account_status")
      .eq("id", session.user_id)
      .single();

    if (
      !profile ||
      profile.account_status !== "active" ||
      profile.username.toLowerCase() !== username.toLowerCase()
    ) {
      return new NextResponse(null, { status: 204 });
    }

    const { data: isBanned } = await admin.rpc("has_active_punishment", { p_user_id: profile.id });
    if (isBanned) {
      return new NextResponse(null, { status: 204 });
    }

    // Consume single-use handshake immediately
    await admin
      .from("game_sessions")
      .update({ verified_at: new Date().toISOString() })
      .eq("id", session.id);

    const yggProfile = await buildYggdrasilProfileByUserId(profile.id, true);
    if (!yggProfile) {
      return new NextResponse(null, { status: 204 });
    }

    return NextResponse.json(yggProfile);
  } catch (err) {
    console.error("[/api/yggdrasil/sessionserver/hasJoined]", err);
    return new NextResponse(null, { status: 204 });
  }
}
