"use server";

import { z } from "zod";
import { headers } from "next/headers";
import { isSupabaseConfigured, getPublicEnv } from "@/lib/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { validateMinecraftNickname } from "@/lib/minecraft/validation";
import { checkRateLimit } from "@/lib/security/rate-limit";

const RegisterSchema = z
  .object({
    username: z.string().min(3).max(16),
    email: z.string().email().max(160),
    password: z.string().min(8).max(128),
    confirmPassword: z.string().min(8).max(128),
    acceptTerms: z.boolean(),
    locale: z.enum(["ka", "en", "ru"]).default("ka"),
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
    redirectTo: `${siteUrl}/dashboard?tab=security`,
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

export async function deleteAccountAction(confirmationText: string): Promise<ActionResult> {
  if (confirmationText !== "DELETE") {
    return { ok: false, code: "CONFIRMATION_REQUIRED" };
  }
  if (!isSupabaseConfigured()) return { ok: false, code: "BACKEND_NOT_CONFIGURED" };

  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, code: "BACKEND_NOT_CONFIGURED" };

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, code: "UNAUTHORIZED" };

  const admin = createSupabaseAdminClient();
  const { error } = await admin.auth.admin.deleteUser(user.id);
  if (error) return { ok: false, code: "DELETE_FAILED", message: error.message };

  await supabase.auth.signOut();
  return { ok: true };
}
