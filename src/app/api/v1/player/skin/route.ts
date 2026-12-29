import { apiSuccess } from "@/lib/api/response";
import { requireLauncherAuth } from "@/lib/launcher/auth-guard";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export async function GET(request: Request) {
  const auth = await requireLauncherAuth(request);
  if (!auth.ok) return auth.response;

  const admin = createSupabaseAdminClient();
  const { data: skin } = await admin
    .from("player_skins")
    .select("id, name, storage_path, model, width, height, sha256_hash, created_at")
    .eq("user_id", auth.claims.sub)
    .eq("is_active", true)
    .single();

  if (!skin) {
    return apiSuccess({
      playerUuid: auth.claims.player_uuid,
      hasCustomSkin: false,
      model: "classic",
      url: `${process.env.NEXT_PUBLIC_SITE_URL || ""}/images/default-skin.png`,
    });
  }

  const { data: pub } = admin.storage.from("skins").getPublicUrl(skin.storage_path);
  return apiSuccess({
    playerUuid: auth.claims.player_uuid,
    hasCustomSkin: true,
    id: skin.id,
    name: skin.name,
    model: skin.model,
    width: skin.width,
    height: skin.height,
    sha256: skin.sha256_hash,
    url: pub.publicUrl,
  });
}
