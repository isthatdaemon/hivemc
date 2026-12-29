"use server";

import { revalidatePath } from "next/cache";
import { isSupabaseConfigured } from "@/lib/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { hasPermission, normalizeRole } from "@/lib/auth/roles";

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

export async function setChristmasEventAction(
  enabled: boolean,
): Promise<{ ok: boolean; enabled?: boolean; error?: string }> {
  if (!isSupabaseConfigured()) {
    return { ok: false, error: "Supabase is not configured." };
  }

  try {
    const supabase = await createSupabaseServerClient();

    if (!supabase) {
      return {
        ok: false,
        error: "Failed to initialize Supabase client.",
      };
    }

    const {
      data: { user },
      error: authErr,
    } = await supabase.auth.getUser();

    if (authErr || !user) {
      return { ok: false, error: "Authentication required." };
    }

    const admin = createSupabaseAdminClient();
    const { data: profile, error: profErr } = await admin
      .from("profiles")
      .select("id, username, role")
      .eq("id", user.id)
      .single();

    if (profErr || !profile) {
      return { ok: false, error: "Unable to verify administrator profile." };
    }

    const role = normalizeRole(profile.role);
    if (!hasPermission(role, "servers.manage")) {
      return {
        ok: false,
        error: "Only Admins and Founders can toggle the Christmas Event.",
      };
    }

    const nextState = Boolean(enabled);
    const { error: upsertErr } = await admin.from("site_settings").upsert(
      {
        key: "christmas_event",
        value: { enabled: nextState },
        updated_at: new Date().toISOString(),
        updated_by: profile.id,
      },
      { onConflict: "key" },
    );

    if (upsertErr) {
      return { ok: false, error: upsertErr.message };
    }

    // Best-effort audit log entry
    try {
      await admin.from("audit_logs").insert({
        actor_id: profile.id,
        actor_username: profile.username,
        actor_role: role,
        action: nextState
          ? "christmas_event.enable"
          : "christmas_event.disable",
        target_type: "site_settings",
        target_id: "christmas_event",
        details: { enabled: nextState },
      });
    } catch {
      // Do not fail toggle if audit log schema differs
    }

    revalidatePath("/", "layout");
    revalidatePath("/servers");
    revalidatePath("/news");
    revalidatePath("/store");
    revalidatePath("/admin");

    return { ok: true, enabled: nextState };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : "Failed to update Christmas Event setting.",
    };
  }
}
