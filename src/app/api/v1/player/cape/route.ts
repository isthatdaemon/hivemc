import { apiSuccess } from "@/lib/api/response";
import { requireLauncherAuth } from "@/lib/launcher/auth-guard";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export async function GET(request: Request) {
  const auth = await requireLauncherAuth(request);
  if (!auth.ok) return auth.response;

  const admin = createSupabaseAdminClient();
  const { data: equipped } = await admin
    .from("player_capes")
    .select("cape_id, is_custom, custom_storage_path, custom_name, capes(id, name_en, category, storage_path)")
    .eq("user_id", auth.claims.sub)
    .eq("is_equipped", true)
    .single();

  if (!equipped) {
    return apiSuccess({
      playerUuid: auth.claims.player_uuid,
      hasCape: false,
      url: null,
    });
  }

  const capeRow = Array.isArray(equipped.capes) ? equipped.capes[0] : equipped.capes;
  const bucket = equipped.is_custom ? "custom-capes" : "capes";
  const path = equipped.is_custom ? equipped.custom_storage_path : capeRow?.storage_path;
  const url = path ? admin.storage.from(bucket).getPublicUrl(path).data.publicUrl : null;

  return apiSuccess({
    playerUuid: auth.claims.player_uuid,
    hasCape: true,
    capeId: equipped.cape_id,
    name: equipped.is_custom ? equipped.custom_name : capeRow?.name_en,
    category: equipped.is_custom ? "custom" : capeRow?.category,
    url,
  });
}
