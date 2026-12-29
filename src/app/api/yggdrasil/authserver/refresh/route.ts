import { NextResponse } from "next/server";
import { verifyLauncherAccessToken, signLauncherAccessToken } from "@/lib/launcher/tokens";
import { buildYggdrasilProfileByUserId, yggError } from "@/lib/yggdrasil/helpers";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      accessToken?: string;
      clientToken?: string;
      requestUser?: boolean;
    };

    if (!body.accessToken) {
      return yggError(403, "ForbiddenOperationException", "Invalid token.");
    }

    const claims = await verifyLauncherAccessToken(body.accessToken);
    if (!claims) {
      return yggError(403, "ForbiddenOperationException", "Invalid or expired token.");
    }

    const admin = createSupabaseAdminClient();
    const { data: profile } = await admin
      .from("profiles")
      .select("id, player_uuid, username, account_status")
      .eq("id", claims.sub)
      .single();

    if (!profile || profile.account_status !== "active") {
      return yggError(403, "ForbiddenOperationException", "Account restricted.");
    }

    const { token: newAccessToken } = await signLauncherAccessToken({
      sub: profile.id,
      player_uuid: profile.player_uuid,
      username: profile.username,
      sid: claims.sid,
    });

    const selectedProfile = await buildYggdrasilProfileByUserId(profile.id, true);
    if (!selectedProfile) {
      return yggError(404, "NotFound", "Profile not found.");
    }

    return NextResponse.json({
      accessToken: newAccessToken,
      clientToken: body.clientToken || "",
      selectedProfile,
      ...(body.requestUser ? { user: { id: selectedProfile.id, properties: [] } } : {}),
    });
  } catch (err) {
    console.error("[/api/yggdrasil/authserver/refresh]", err);
    return yggError(500, "InternalServerError", "Token refresh error.");
  }
}
