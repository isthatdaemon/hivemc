"use server";

import { revalidatePath } from "next/cache";
import { isSupabaseConfigured } from "@/lib/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { hasPermission, normalizeRole } from "@/lib/auth/roles";

export const DEFAULT_DISCORD_INVITE = "https://discord.gg/KJqF4MDw2";

export function isValidDiscordInviteUrl(raw: string): boolean {
  try {
    const u = new URL(raw.trim());
    if (u.protocol !== "https:") return false;
    const host = u.hostname.toLowerCase();
    return host === "discord.gg" || host === "www.discord.gg" || host === "discord.com" || host === "www.discord.com";
  } catch {
    return false;
  }
}

export async function getChristmasEventEnabled(): Promise<boolean> {
  if (!isSupabaseConfigured()) return false;
  try {
    const admin = createSupabaseAdminClient();
    const { data, error } = await admin
      .from("site_settings")
      .select("value")
      .eq("key", "christmas_event")
      .maybeSingle();

    if (error || !data?.value || typeof data.value !== "object") {
      return false;
    }
    return Boolean((data.value as Record<string, unknown>).enabled);
  } catch {
    return false;
  }
}

export async function getDiscordInviteSetting(): Promise<{ url: string; guildId: string | null }> {
  if (!isSupabaseConfigured()) {
    return { url: DEFAULT_DISCORD_INVITE, guildId: null };
  }
  try {
    const admin = createSupabaseAdminClient();
    const { data } = await admin
      .from("site_settings")
      .select("value")
      .eq("key", "discord_invite")
      .maybeSingle();

    const val = (data?.value && typeof data.value === "object" ? data.value : {}) as Record<string, unknown>;
    const url = typeof val.url === "string" && isValidDiscordInviteUrl(val.url) ? val.url : DEFAULT_DISCORD_INVITE;
    const guildId = typeof val.guildId === "string" && val.guildId.trim() ? val.guildId.trim() : null;
    return { url, guildId };
  } catch {
    return { url: DEFAULT_DISCORD_INVITE, guildId: null };
  }
}

async function requireAdminActor() {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { error: "Supabase is not configured." };
  const {
    data: { user },
    error: authErr,
  } = await supabase.auth.getUser();
  if (authErr || !user) return { error: "Authentication required." };

  const admin = createSupabaseAdminClient();
  const { data: profile, error: profErr } = await admin
    .from("profiles")
    .select("id, username, role")
    .eq("id", user.id)
    .single();
  if (profErr || !profile) return { error: "Unable to verify administrator profile." };

  const role = normalizeRole(profile.role);
  if (!hasPermission(role, "servers.manage")) {
    return { error: "Only Admins and Founders can update site settings." };
  }
  return { admin, profile, role };
}

export async function setChristmasEventAction(
  enabled: boolean
): Promise<{ ok: boolean; enabled?: boolean; error?: string }> {
  if (!isSupabaseConfigured()) return { ok: false, error: "Supabase is not configured." };
  try {
    const ctx = await requireAdminActor();
    if ("error" in ctx) return { ok: false, error: ctx.error };

    const nextState = Boolean(enabled);
    const { error: upsertErr } = await ctx.admin.from("site_settings").upsert(
      {
        key: "christmas_event",
        value: { enabled: nextState },
        updated_at: new Date().toISOString(),
        updated_by: ctx.profile.id,
      },
      { onConflict: "key" }
    );
    if (upsertErr) return { ok: false, error: upsertErr.message };

    try {
      await ctx.admin.from("audit_logs").insert({
        actor_id: ctx.profile.id,
        actor_username: ctx.profile.username,
        actor_role: ctx.role,
        action: nextState ? "christmas_event.enable" : "christmas_event.disable",
        target_type: "site_settings",
        target_id: "christmas_event",
        details: { enabled: nextState },
      });
    } catch {
      // non-fatal
    }

    revalidatePath("/", "layout");
    return { ok: true, enabled: nextState };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Failed to update Christmas Event setting.",
    };
  }
}

export async function setDiscordInviteAction(
  url: string,
  guildId?: string | null
): Promise<{ ok: boolean; url?: string; error?: string }> {
  if (!isSupabaseConfigured()) return { ok: false, error: "Supabase is not configured." };
  const cleanUrl = url.trim();
  if (!isValidDiscordInviteUrl(cleanUrl)) {
    return {
      ok: false,
      error: "Please enter a valid https://discord.gg/... or https://discord.com/invite/... URL.",
    };
  }

  try {
    const ctx = await requireAdminActor();
    if ("error" in ctx) return { ok: false, error: ctx.error };

    const cleanGuildId = guildId?.trim() || null;
    const { error: upsertErr } = await ctx.admin.from("site_settings").upsert(
      {
        key: "discord_invite",
        value: { url: cleanUrl, guildId: cleanGuildId },
        updated_at: new Date().toISOString(),
        updated_by: ctx.profile.id,
      },
      { onConflict: "key" }
    );
    if (upsertErr) return { ok: false, error: upsertErr.message };

    try {
      await ctx.admin.from("audit_logs").insert({
        actor_id: ctx.profile.id,
        actor_username: ctx.profile.username,
        actor_role: ctx.role,
        action: "discord_invite.update",
        target_type: "site_settings",
        target_id: "discord_invite",
        details: { url: cleanUrl, guildId: cleanGuildId },
      });
    } catch {
      // non-fatal
    }

    revalidatePath("/", "layout");
    revalidatePath("/api/v1/stats/live");
    return { ok: true, url: cleanUrl };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Failed to update Discord invite URL.",
    };
  }
}
