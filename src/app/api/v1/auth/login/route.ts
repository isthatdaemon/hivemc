import { z } from "zod";
import { apiSuccess, apiError } from "@/lib/api/response";
import { isSupabaseConfigured } from "@/lib/env";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import {
  generateOpaqueToken,
  hashToken,
  REFRESH_TOKEN_TTL_DAYS,
  signLauncherAccessToken,
} from "@/lib/launcher/tokens";

const LoginSchema = z.object({
  identifier: z.string().min(3).max(120), // Minecraft nickname OR email
  password: z.string().min(1).max(200),
  deviceName: z.string().min(1).max(80).optional(),
});

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const limit = checkRateLimit(`launcher-login:${ip}`, 10, 60_000);
    if (!limit.allowed) {
      return apiError("RATE_LIMITED", "Too many login attempts. Please wait a minute.", 429);
    }

    if (!isSupabaseConfigured()) {
      return apiError(
        "BACKEND_NOT_CONFIGURED",
        "Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY on Vercel.",
        503
      );
    }

    if (!process.env.SUPABASE_SECRET_KEY?.trim()) {
      return apiError(
        "BACKEND_NOT_CONFIGURED",
        "Missing SUPABASE_SECRET_KEY in Vercel environment variables.",
        503
      );
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
    }

    const parsed = LoginSchema.safeParse(body);
    if (!parsed.success) {
      return apiError("VALIDATION_ERROR", "Invalid login credentials format.", 400, parsed.error.flatten());
    }

    const { identifier, password, deviceName } = parsed.data;
    const admin = createSupabaseAdminClient();

    // Resolve email if player logged in with Minecraft nickname
    let email = identifier.trim();
    if (!email.includes("@")) {
      const { data: matched } = await admin
        .from("profiles")
        .select("email")
        .ilike("username", email)
        .single();

      if (!matched?.email) {
        return apiError("INVALID_CREDENTIALS", "Invalid nickname/email or password.", 401);
      }
      email = matched.email;
    }

    const supabase = await createSupabaseServerClient();
    if (!supabase) {
      return apiError("BACKEND_NOT_CONFIGURED", "Supabase client unavailable.", 503);
    }

    const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (authError || !authData.user) {
      return apiError("INVALID_CREDENTIALS", "Invalid nickname/email or password.", 401);
    }

    const { data: profile } = await admin
      .from("profiles")
      .select("id, player_uuid, username, email, account_status")
      .eq("id", authData.user.id)
      .single();

    if (!profile) {
      return apiError("PROFILE_NOT_FOUND", "Player profile not found.", 404);
    }

    if (profile.account_status !== "active") {
      return apiError("ACCOUNT_RESTRICTED", `Account is ${profile.account_status}.`, 403);
    }

    const { data: isBanned } = await admin.rpc("has_active_punishment", { p_user_id: profile.id });
    if (isBanned) {
      await admin.from("login_history").insert({
        user_id: profile.id,
        source: "launcher",
        ip_address: ip,
        user_agent: request.headers.get("user-agent"),
        success: false,
        failure_reason: "active_punishment",
      });
      return apiError("PLAYER_BANNED", "Your account is currently banned or suspended.", 403);
    }

    // Create launcher session with SHA-256 hashed refresh token
    const refreshToken = generateOpaqueToken(32);
    const refreshTokenHash = hashToken(refreshToken);
    const expiresAt = new Date(Date.now() + REFRESH_TOKEN_TTL_DAYS * 86_400_000).toISOString();

    const { data: session, error: sessionErr } = await admin
      .from("launcher_sessions")
      .insert({
        user_id: profile.id,
        player_uuid: profile.player_uuid,
        refresh_token_hash: refreshTokenHash,
        device_name: deviceName || "Hive Modded MC Launcher",
        ip_address: ip,
        user_agent: request.headers.get("user-agent"),
        expires_at: expiresAt,
      })
      .select("id")
      .single();

    if (sessionErr || !session) {
      console.error("[/api/v1/auth/login] Session insert error:", sessionErr);
      return apiError("SESSION_CREATE_FAILED", sessionErr?.message || "Failed to create launcher session.", 500);
    }

    await admin.from("profiles").update({ last_login_at: new Date().toISOString() }).eq("id", profile.id);
    await admin.from("login_history").insert({
      user_id: profile.id,
      source: "launcher",
      ip_address: ip,
      user_agent: request.headers.get("user-agent"),
      success: true,
    });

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
      refreshToken,
      refreshExpiresAt: expiresAt,
      player: {
        id: profile.id,
        playerUuid: profile.player_uuid,
        username: profile.username,
        emailVerified: Boolean(authData.user.email_confirmed_at),
      },
    });
  } catch (err) {
    console.error("[/api/v1/auth/login] Unhandled error:", err);
    return apiError(
      "INTERNAL_SERVER_ERROR",
      err instanceof Error ? err.message : "Unexpected server error during launcher login.",
      500
    );
  }
}
