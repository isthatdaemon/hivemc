"use server";

import { z } from "zod";
import { isSupabaseConfigured } from "@/lib/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { validateMinecraftNickname } from "@/lib/minecraft/validation";
import type { ActionResult } from "./auth";

export async function checkNicknameAvailability(
  rawNickname: string
): Promise<ActionResult<{ available: boolean; normalized: string }>> {
  const check = validateMinecraftNickname(rawNickname);
  if (!check.valid) {
    return { ok: false, code: `NICKNAME_${check.code}`, data: { available: false, normalized: check.normalized } };
  }

  if (!isSupabaseConfigured()) {
    return { ok: true, data: { available: true, normalized: check.normalized } };
  }

  const admin = createSupabaseAdminClient();
  const { data } = await admin
    .from("profiles")
    .select("id")
    .ilike("username", check.normalized)
    .maybeSingle();

  return { ok: true, data: { available: !data, normalized: check.normalized } };
}

export async function changeNicknameAction(
  newNickname: string
): Promise<ActionResult<{ username: string; playerUuid: string; nextAllowedAt: string }>> {
  const check = validateMinecraftNickname(newNickname);
  if (!check.valid) {
    return { ok: false, code: `NICKNAME_${check.code}` };
  }

  if (!isSupabaseConfigured()) {
    return { ok: false, code: "BACKEND_NOT_CONFIGURED" };
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, code: "BACKEND_NOT_CONFIGURED" };

  const { data, error } = await supabase.rpc("change_player_nickname", {
    p_new_username: check.normalized,
    p_cooldown_days: 30,
  });

  if (error || !data?.ok) {
    return {
      ok: false,
      code: data?.code || "NICKNAME_CHANGE_FAILED",
      message: error?.message,
    };
  }

  return {
    ok: true,
    data: {
      username: data.username,
      playerUuid: data.player_uuid,
      nextAllowedAt: data.next_allowed_at,
    },
  };
}

const SettingsSchema = z.object({
  preferred_locale: z.enum(["ka", "en", "ru"]).optional(),
  email_notifications: z.boolean().optional(),
  security_alerts: z.boolean().optional(),
  marketing_emails: z.boolean().optional(),
  profile_visibility: z.enum(["public", "friends", "private"]).optional(),
  show_playtime: z.boolean().optional(),
});

export async function updateSettingsAction(input: unknown): Promise<ActionResult> {
  const parsed = SettingsSchema.safeParse(input);
  if (!parsed.success) return { ok: false, code: "VALIDATION_ERROR" };
  if (!isSupabaseConfigured()) return { ok: false, code: "BACKEND_NOT_CONFIGURED" };

  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, code: "BACKEND_NOT_CONFIGURED" };

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, code: "UNAUTHORIZED" };

  const { error } = await supabase
    .from("player_settings")
    .update(parsed.data)
    .eq("user_id", user.id);

  if (error) return { ok: false, code: "UPDATE_FAILED", message: error.message };
  return { ok: true };
}

export async function revokeSessionAction(sessionId: string): Promise<ActionResult> {
  if (!isSupabaseConfigured()) return { ok: false, code: "BACKEND_NOT_CONFIGURED" };
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, code: "BACKEND_NOT_CONFIGURED" };

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, code: "UNAUTHORIZED" };

  const now = new Date().toISOString();
  const { error } = await supabase
    .from("launcher_sessions")
    .update({ revoked_at: now })
    .eq("id", sessionId)
    .eq("user_id", user.id);

  if (error) return { ok: false, code: "REVOKE_FAILED", message: error.message };
  return { ok: true };
}

export async function revokeAllSessionsAction(): Promise<ActionResult> {
  if (!isSupabaseConfigured()) return { ok: false, code: "BACKEND_NOT_CONFIGURED" };
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, code: "BACKEND_NOT_CONFIGURED" };

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, code: "UNAUTHORIZED" };

  const admin = createSupabaseAdminClient();
  const now = new Date().toISOString();
  await admin.from("launcher_sessions").update({ revoked_at: now }).eq("user_id", user.id).is("revoked_at", null);
  await admin.from("game_sessions").update({ revoked_at: now }).eq("user_id", user.id).is("revoked_at", null);
  await supabase.auth.signOut({ scope: "global" });

  return { ok: true };
}
