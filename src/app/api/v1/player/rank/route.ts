import { apiSuccess } from "@/lib/api/response";
import { requireLauncherAuth } from "@/lib/launcher/auth-guard";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export async function GET(request: Request) {
  const auth = await requireLauncherAuth(request);
  if (!auth.ok) return auth.response;

  const admin = createSupabaseAdminClient();
  const { data: ranks } = await admin
    .from("player_ranks")
    .select("rank_id, granted_at, expires_at, ranks(id, name, color, priority, can_upload_custom_cape)")
    .eq("user_id", auth.claims.sub)
    .eq("is_active", true);

  const normalized = (ranks || [])
    .filter((r) => !r.expires_at || new Date(r.expires_at).getTime() > Date.now())
    .map((r) => {
      const rank = Array.isArray(r.ranks) ? r.ranks[0] : r.ranks;
      return {
        id: rank?.id ?? r.rank_id,
        name: rank?.name ?? r.rank_id,
        color: rank?.color ?? "#A1A1AA",
        priority: rank?.priority ?? 0,
        canUploadCustomCape: Boolean(rank?.can_upload_custom_cape),
        expiresAt: r.expires_at,
      };
    })
    .sort((a, b) => b.priority - a.priority);

  return apiSuccess({
    playerUuid: auth.claims.player_uuid,
    primaryRank: normalized[0] ?? { id: "default", name: "PLAYER", color: "#A1A1AA", priority: 0, canUploadCustomCape: false },
    allRanks: normalized,
  });
}
