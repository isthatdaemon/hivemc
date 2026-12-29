import { apiSuccess } from "@/lib/api/response";
import { getPublicEnv, getLauncherSigningKeys, isSupabaseConfigured } from "@/lib/env";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { SITE_CONFIG } from "@/data/mockData";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET() {
  const { siteUrl } = getPublicEnv();
  const { publicKey } = getLauncherSigningKeys();

  let modpacks: Array<{
    id: string;
    name: string;
    modpack: string;
    version: string;
    modloader: string;
    manifestUrl: string | null;
  }> = [];

  if (isSupabaseConfigured()) {
    try {
      const admin = createSupabaseAdminClient();
      const { data } = await admin
        .from("servers")
        .select("id, name, modpack, version, modloader, manifest_url, is_visible, display_order");
      modpacks = (data || [])
        .filter((s) => s.is_visible !== false)
        .sort((a, b) => Number(a.display_order ?? 0) - Number(b.display_order ?? 0))
        .map((s) => ({
          id: s.id,
          name: s.name,
          modpack: s.modpack,
          version: s.version,
          modloader: s.modloader || "NeoForge",
          manifestUrl: s.manifest_url || null,
        }));
    } catch {
      modpacks = [];
    }
  }

  return apiSuccess({
    brand: "Hive Modded MC",
    apiVersion: "v1",
    launcherVersion: SITE_CONFIG.launcherVersion,
    minLauncherVersion: "2.0.0",
    siteUrl,
    discordUrl: SITE_CONFIG.discordUrl,
    currency: {
      code: "HC",
      name: "Hive Coins",
      ratePerGel: 100,
    },
    endpoints: {
      login: `${siteUrl}/api/v1/auth/login`,
      refresh: `${siteUrl}/api/v1/auth/refresh`,
      logout: `${siteUrl}/api/v1/auth/logout`,
      me: `${siteUrl}/api/v1/auth/me`,
      profile: `${siteUrl}/api/v1/player/profile`,
      skin: `${siteUrl}/api/v1/player/skin`,
      cape: `${siteUrl}/api/v1/player/cape`,
      rank: `${siteUrl}/api/v1/player/rank`,
      sessionCreate: `${siteUrl}/api/v1/session/create`,
      sessionVerify: `${siteUrl}/api/v1/session/verify`,
    },
    modpacks,
    publicSigningKey: publicKey || null,
  });
}
