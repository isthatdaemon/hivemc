"use server";

import { z } from "zod";
import { headers } from "next/headers";
import { isSupabaseConfigured, getPublicEnv } from "@/lib/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { validateMinecraftNickname } from "@/lib/minecraft/validation";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { normalizeRole } from "@/lib/auth/rbac";

const RegisterSchema = z
  .object({
    username: z.string().min(3).max(16),
    email: z.string().email().max(160),
    password: z.string().min(8).max(128),
    confirmPassword: z.string().min(8).max(128),
    acceptTerms: z.boolean(),
    locale: z.enum(["en", "ka"]).default("en"),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: "PASSWORD_MISMATCH",
    path: ["confirmPassword"],
  })
  .refine((d) => d.acceptTerms === true, {
    message: "TERMS_REQUIRED",
    path: ["acceptTerms"],
  });

const LoginSchema = z.object({
  identifier: z.string().min(3).max(160),
  password: z.string().min(1).max(128),
});

export interface ActionResult<T = undefined> {
  ok: boolean;
  code?: string;
  message?: string;
  data?: T;
}

async function getActionIp() {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0].trim() || h.get("x-real-ip") || "unknown";
}

export async function registerAction(input: unknown): Promise<ActionResult<{ emailVerificationRequired: boolean }>> {
  const ip = await getActionIp();
  if (!checkRateLimit(`web-register:${ip}`, 5, 60_000).allowed) {
    return { ok: false, code: "RATE_LIMITED", message: "Too many registration attempts." };
  }

  const parsed = RegisterSchema.safeParse(input);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return { ok: false, code: first?.message || "VALIDATION_ERROR", message: "Invalid registration input." };
  }

  const nickCheck = validateMinecraftNickname(parsed.data.username);
  if (!nickCheck.valid) {
    return { ok: false, code: `NICKNAME_${nickCheck.code}`, message: "Invalid Minecraft nickname." };
  }

  if (!isSupabaseConfigured()) {
    return { ok: false, code: "BACKEND_NOT_CONFIGURED", message: "Supabase is not configured yet." };
  }

  const admin = createSupabaseAdminClient();
  const { data: existingNick } = await admin
    .from("profiles")
    .select("id")
    .ilike("username", nickCheck.normalized)
    .maybeSingle();

  if (existingNick) {
    return { ok: false, code: "NICKNAME_TAKEN", message: "That Minecraft nickname is already taken." };
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, code: "BACKEND_NOT_CONFIGURED" };

  const { siteUrl } = getPublicEnv();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email.trim().toLowerCase(),
    password: parsed.data.password,
    options: {
      emailRedirectTo: `${siteUrl}/dashboard`,
      data: {
        username: nickCheck.normalized,
        locale: parsed.data.locale,
      },
    },
  });

  if (error) {
    return { ok: false, code: "REGISTER_FAILED", message: error.message };
  }

  return {
    ok: true,
    data: { emailVerificationRequired: !data.session },
  };
}

export async function loginAction(input: unknown): Promise<ActionResult> {
  const ip = await getActionIp();
  if (!checkRateLimit(`web-login:${ip}`, 10, 60_000).allowed) {
    return { ok: false, code: "RATE_LIMITED", message: "Too many login attempts." };
  }

  const parsed = LoginSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, code: "VALIDATION_ERROR", message: "Invalid credentials." };
  }

  if (!isSupabaseConfigured()) {
    return { ok: false, code: "BACKEND_NOT_CONFIGURED", message: "Supabase is not configured yet." };
  }

  let email = parsed.data.identifier.trim();
  const admin = createSupabaseAdminClient();

  if (!email.includes("@")) {
    const { data: matched } = await admin
      .from("profiles")
      .select("email")
      .ilike("username", email)
      .maybeSingle();

    if (!matched?.email) {
      return { ok: false, code: "INVALID_CREDENTIALS", message: "Invalid nickname/email or password." };
    }
    email = matched.email;
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, code: "BACKEND_NOT_CONFIGURED" };

  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password: parsed.data.password,
  });

  if (error || !data.user) {
    return { ok: false, code: "INVALID_CREDENTIALS", message: "Invalid nickname/email or password." };
  }

  await admin.from("profiles").update({ last_login_at: new Date().toISOString() }).eq("id", data.user.id);
  await admin.from("login_history").insert({
    user_id: data.user.id,
    source: "website",
    ip_address: ip,
    success: true,
  });

  return { ok: true };
}

export async function logoutAction(): Promise<ActionResult> {
  const supabase = await createSupabaseServerClient();
  if (supabase) {
    await supabase.auth.signOut();
  }
  return { ok: true };
}

export async function forgotPasswordAction(email: string): Promise<ActionResult> {
  const parsed = z.string().email().safeParse(email);
  if (!parsed.success) return { ok: false, code: "INVALID_EMAIL" };
  if (!isSupabaseConfigured()) return { ok: false, code: "BACKEND_NOT_CONFIGURED" };

  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, code: "BACKEND_NOT_CONFIGURED" };

  const { siteUrl } = getPublicEnv();
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.trim().toLowerCase(), {
    redirectTo: `${siteUrl}/reset-password`,
  });
  if (error) return { ok: false, code: "RESET_FAILED", message: error.message };
  return { ok: true };
}

/**
 * Updating password automatically revokes ALL active launcher & game sessions!
 */
export async function updatePasswordAction(newPassword: string): Promise<ActionResult> {
  if (newPassword.length < 8) return { ok: false, code: "PASSWORD_TOO_SHORT" };
  if (!isSupabaseConfigured()) return { ok: false, code: "BACKEND_NOT_CONFIGURED" };

  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, code: "BACKEND_NOT_CONFIGURED" };

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, code: "UNAUTHORIZED" };

  const { error } = await supabase.auth.updateUser({ password: newPassword });
  if (error) return { ok: false, code: "UPDATE_FAILED", message: error.message };

  const admin = createSupabaseAdminClient();
  const now = new Date().toISOString();
  await admin.from("launcher_sessions").update({ revoked_at: now }).eq("user_id", user.id).is("revoked_at", null);
  await admin.from("game_sessions").update({ revoked_at: now }).eq("user_id", user.id).is("revoked_at", null);
  await admin.from("audit_logs").insert({
    user_id: user.id,
    actor: "user",
    action: "security.password_changed",
    details: { revokedLauncherSessions: true },
  });

  return { ok: true };
}

export async function getCurrentSessionUser() {
  if (!isSupabaseConfigured()) return null;
  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const admin = createSupabaseAdminClient();

  const [profileRes, walletRes, statsRes, ranksRes, purchasesRes, skinsRes, capesRes] = await Promise.all([
    admin.from("profiles").select("*").eq("id", user.id).maybeSingle(),
    admin.from("wallets").select("balance_hc").eq("user_id", user.id).maybeSingle(),
    admin.from("player_statistics").select("total_playtime_seconds").eq("user_id", user.id).maybeSingle(),
    admin
      .from("player_ranks")
      .select("rank_id, expires_at, ranks(name, color, priority)")
      .eq("user_id", user.id)
      .eq("is_active", true),
    admin
      .from("purchases")
      .select("id, item_name, category, amount_hc, status, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(50),
    admin
      .from("player_skins")
      .select("id, name, storage_path, model, is_active, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false }),
    admin
      .from("player_capes")
      .select("id, custom_name, custom_storage_path, is_custom, is_equipped, acquired_at")
      .eq("user_id", user.id)
      .eq("is_custom", true)
      .order("acquired_at", { ascending: false }),
  ]);

  const profile = profileRes.data;
  const activeRanks = (ranksRes.data || [])
    .filter((r: { expires_at: string | null }) => !r.expires_at || new Date(r.expires_at).getTime() > Date.now())
    .map((r: { rank_id: string; ranks: { name: string; color: string; priority: number } | { name: string; color: string; priority: number }[] | null }) => {
      const rankRow = Array.isArray(r.ranks) ? r.ranks[0] : r.ranks;
      return {
        name: rankRow?.name || r.rank_id.toUpperCase(),
        color: rankRow?.color || "#A1A1AA",
        priority: rankRow?.priority ?? 0,
      };
    })
    .sort((a: { priority: number }, b: { priority: number }) => b.priority - a.priority);

  const primaryRank = activeRanks[0] || { name: "PLAYER", color: "#A1A1AA" };
  const playtimeSeconds = Number(statsRes.data?.total_playtime_seconds ?? 0);

  const savedSkins = (skinsRes.data || []).map((s: { id: string; name: string; storage_path: string; model: string; is_active: boolean; created_at: string }) => ({
    id: s.id,
    name: s.name,
    url: admin.storage.from("skins").getPublicUrl(s.storage_path).data.publicUrl,
    model: (s.model === "slim" ? "slim" : "classic") as "classic" | "slim",
    isActive: Boolean(s.is_active),
    date: (s.created_at || "").slice(0, 10),
  }));
  const activeSkin = savedSkins.find((s) => s.isActive) || null;

  const savedCapes = (capesRes.data || [])
    .filter((c: { custom_storage_path: string | null }) => Boolean(c.custom_storage_path))
    .map((c: { id: string; custom_name: string | null; custom_storage_path: string; is_equipped: boolean; acquired_at: string }) => ({
      id: c.id,
      name: c.custom_name || "Custom Cape",
      url: admin.storage.from("custom-capes").getPublicUrl(c.custom_storage_path).data.publicUrl,
      isEquipped: Boolean(c.is_equipped),
      date: (c.acquired_at || "").slice(0, 10),
    }));
  const activeCape = savedCapes.find((c) => c.isEquipped) || null;

  return {
    id: user.id,
    activeSkinUrl: activeSkin?.url || "/images/default-skin.png",
    activeSkinModel: activeSkin?.model || "classic",
    activeCapeUrl: activeCape?.url || null,
    activeCapeId: activeCape?.id || null,
    skins: savedSkins,
    capes: savedCapes,
    playerUuid: profile?.player_uuid || undefined,
    username: profile?.username || (user.user_metadata?.username as string) || user.email?.split("@")[0] || "Player",
    email: profile?.email || user.email || "",
    emailVerified: Boolean(user.email_confirmed_at),
    accountStatus: profile?.account_status || "active",
    role: normalizeRole(profile?.role),
    rank: primaryRank.name,
    rankColor: primaryRank.color,
    hiveCoins: Number(walletRes.data?.balance_hc ?? 0),
    playtimeHours: Math.round((playtimeSeconds / 3600) * 10) / 10,
    registeredAt: (profile?.created_at || user.created_at || new Date().toISOString()).slice(0, 10),
    lastLoginAt: profile?.last_login_at || null,
    purchases: (purchasesRes.data || []).map((p: { id: string; item_name: string; category: string; amount_hc: number; status: string; created_at: string }) => ({
      id: p.id,
      item: p.item_name,
      category: p.category as "ranks" | "coins" | "keys" | "cosmetics" | "services",
      amountHC: Number(p.amount_hc),
      date: (p.created_at || "").slice(0, 10),
      status: (p.status === "pending" ? "pending" : "completed") as "completed" | "pending",
    })),
  };
}

export async function changePasswordWithCurrentAction(input: {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}): Promise<ActionResult> {
  if (!input.currentPassword) return { ok: false, code: "MISSING_CURRENT", message: "Current password is required." };
  if (input.newPassword.length < 8) return { ok: false, code: "PASSWORD_TOO_SHORT", message: "New password must be at least 8 characters." };
  if (input.newPassword !== input.confirmPassword) return { ok: false, code: "PASSWORD_MISMATCH", message: "New passwords do not match." };
  if (!isSupabaseConfigured()) return { ok: false, code: "BACKEND_NOT_CONFIGURED", message: "Supabase is not configured." };

  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, code: "BACKEND_NOT_CONFIGURED" };

  const { data: { user } } = await supabase.auth.getUser();
  if (!user || !user.email) return { ok: false, code: "UNAUTHORIZED", message: "Please sign in again." };

  // Verify current password first
  const { error: verifyErr } = await supabase.auth.signInWithPassword({
    email: user.email,
    password: input.currentPassword,
  });
  if (verifyErr) {
    return { ok: false, code: "INVALID_CURRENT_PASSWORD", message: "Current password is incorrect." };
  }

  const { error: updateErr } = await supabase.auth.updateUser({ password: input.newPassword });
  if (updateErr) return { ok: false, code: "UPDATE_FAILED", message: updateErr.message };

  const admin = createSupabaseAdminClient();
  const now = new Date().toISOString();
  await admin.from("launcher_sessions").update({ revoked_at: now }).eq("user_id", user.id).is("revoked_at", null);
  await admin.from("game_sessions").update({ revoked_at: now }).eq("user_id", user.id).is("revoked_at", null);
  await admin.from("audit_logs").insert({
    user_id: user.id,
    actor: "user",
    action: "security.password_changed",
    details: { verifiedCurrentPassword: true, revokedLauncherSessions: true },
  });

  return { ok: true };
}

export async function completePasswordRecoveryAction(): Promise<ActionResult> {
  if (!isSupabaseConfigured()) return { ok: true };
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: true };
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: true };

  const admin = createSupabaseAdminClient();
  const now = new Date().toISOString();
  await admin.from("launcher_sessions").update({ revoked_at: now }).eq("user_id", user.id).is("revoked_at", null);
  await admin.from("game_sessions").update({ revoked_at: now }).eq("user_id", user.id).is("revoked_at", null);
  await admin.from("audit_logs").insert({
    user_id: user.id,
    actor: "user",
    action: "security.password_recovered",
    details: { revokedLauncherSessions: true },
  });
  return { ok: true };
}
