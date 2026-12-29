import { apiSuccess, apiError } from "@/lib/api/response";
import { requireLauncherAuth } from "@/lib/launcher/auth-guard";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export async function GET(request: Request) {
  const auth = await requireLauncherAuth(request);
  if (!auth.ok) return auth.response;

  const admin = createSupabaseAdminClient();
  const { data: stats } = await admin
    .from("player_statistics")
    .select("*")
    .eq("user_id", auth.claims.sub)
    .single();

  if (!auth.profile) {
    return apiError("PROFILE_NOT_FOUND", "Player profile not found.", 404);
  }

  return apiSuccess({
    playerUuid: auth.profile.player_uuid,
    username: auth.profile.username,
    accountStatus: auth.profile.account_status,
    role: auth.profile.role,
    avatarUrl: auth.profile.avatar_url,
    statistics: stats || null,
    createdAt: auth.profile.created_at,
  });
}
