import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/env";
import {
  hasPermission,
  normalizeRole,
  PERMISSION_MIN_ROLE,
  type AdminPermission,
  type StaffRole,
} from "./roles";

export * from "./roles";

export type StaffGuardResult =
  | {
      ok: true;
      userId: string;
      username: string;
      role: StaffRole;
      playerUuid: string;
    }
  | {
      ok: false;
      code: string;
      message: string;
    };

export async function requireStaffPermission(permission: AdminPermission): Promise<StaffGuardResult> {
  if (!isSupabaseConfigured() || !process.env.SUPABASE_SECRET_KEY?.trim()) {
    return { ok: false, code: "BACKEND_NOT_CONFIGURED", message: "Supabase server credentials are not configured." };
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return { ok: false, code: "UNAUTHENTICATED", message: "Authentication client unavailable." };
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false, code: "UNAUTHENTICATED", message: "Please sign in first." };
  }

  const admin = createSupabaseAdminClient();
  const { data: profile } = await admin
    .from("profiles")
    .select("id, username, player_uuid, role, account_status")
    .eq("id", user.id)
    .single();

  if (!profile || profile.account_status !== "active") {
    return { ok: false, code: "ACCOUNT_RESTRICTED", message: "Your account is not active." };
  }

  const role = normalizeRole(profile.role);
  if (!hasPermission(role, permission)) {
    return {
      ok: false,
      code: "FORBIDDEN",
      message: `Insufficient permissions. Requires ${PERMISSION_MIN_ROLE[permission].toUpperCase()} role or higher.`,
    };
  }

  return {
    ok: true,
    userId: profile.id,
    username: profile.username,
    role,
    playerUuid: profile.player_uuid,
  };
}
