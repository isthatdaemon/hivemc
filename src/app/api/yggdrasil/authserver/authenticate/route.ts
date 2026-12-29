import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";
import {
  generateOpaqueToken,
  hashToken,
  REFRESH_TOKEN_TTL_DAYS,
  signLauncherAccessToken,
} from "@/lib/launcher/tokens";
import { buildYggdrasilProfileByUserId, yggError } from "@/lib/yggdrasil/helpers";

export async function POST(request: Request) {
  try {
    if (!isSupabaseConfigured() || !process.env.SUPABASE_SECRET_KEY?.trim()) {
      return yggError(503, "ServiceUnavailable", "Supabase backend is not configured.");
    }

    const body = (await request.json().catch(() => ({}))) as {
      username?: string;
      password?: string;
      clientToken?: string;
      requestUser?: boolean;
    };

    const identifier = body.username?.trim();
    const password = body.password || "";
    if (!identifier || !password) {
      return yggError(403, "ForbiddenOperationException", "Invalid credentials. Invalid username or password.");
    }

    const admin = createSupabaseAdminClient();
    let email = identifier;
    if (!email.includes("@")) {
      const { data: matched } = await admin
        .from("profiles")
        .select("email")
        .ilike("username", email)
        .single();
      if (!matched?.email) {
        return yggError(403, "ForbiddenOperationException", "Invalid credentials. Invalid username or password.");
      }
      email = matched.email;
    }

    const supabase = await createSupabaseServerClient();
    if (!supabase) {
      return yggError(503, "ServiceUnavailable", "Auth service unavailable.");
    }

    const { data: authData, error: authErr } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    if (authErr || !authData.user) {
      return yggError(403, "ForbiddenOperationException", "Invalid credentials. Invalid username or password.");
    }

    const { data: profile } = await admin
      .from("profiles")
      .select("id, player_uuid, username, account_status")
      .eq("id", authData.user.id)
      .single();

    if (!profile || profile.account_status !== "active") {
      return yggError(403, "ForbiddenOperationException", "Account is suspended or banned.");
    }

    const { data: isBanned } = await admin.rpc("has_active_punishment", { p_user_id: profile.id });
    if (isBanned) {
      return yggError(403, "ForbiddenOperationException", "Account is currently banned.");
    }

    const clientToken = body.clientToken || generateOpaqueToken(16);
    const refreshToken = generateOpaqueToken(32);
    const expiresAt = new Date(Date.now() + REFRESH_TOKEN_TTL_DAYS * 86_400_000).toISOString();

    const { data: session } = await admin
      .from("launcher_sessions")
      .insert({
        user_id: profile.id,
        player_uuid: profile.player_uuid,
        refresh_token_hash: hashToken(refreshToken),
        device_name: "Yggdrasil Authserver",
        expires_at: expiresAt,
      })
      .select("id")
      .single();

    const { token: accessToken } = await signLauncherAccessToken({
      sub: profile.id,
      player_uuid: profile.player_uuid,
      username: profile.username,
      sid: session?.id || "yggdrasil",
    });

    const selectedProfile = await buildYggdrasilProfileByUserId(profile.id, true);
    if (!selectedProfile) {
      return yggError(404, "NotFound", "Profile not found.");
    }

    return NextResponse.json({
      accessToken,
      clientToken,
      availableProfiles: [selectedProfile],
      selectedProfile,
      ...(body.requestUser ? { user: { id: selectedProfile.id, properties: [] } } : {}),
    });
  } catch (err) {
    console.error("[/api/yggdrasil/authserver/authenticate]", err);
    return yggError(500, "InternalServerError", "Authentication error.");
  }
}
