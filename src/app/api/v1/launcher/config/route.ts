import { apiSuccess } from "@/lib/api/response";
import { getPublicEnv, getLauncherSigningKeys, isSupabaseConfigured } from "@/lib/env";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { SITE_CONFIG } from "@/data/mockData";

export const dynamic = "force-dynamic";
export const revalidate = 0;

interface LauncherModpackEntry {
  id: string;
  name: string;
  modpack: string;
  modpackVersion: string;
  version: string;
  modloader: string;
  loaderVersion: string | null;
  status: "online" | "offline" | "maintenance";
  isEnabled: boolean;
  playersOnline: number;
  playersMax: number;
  tps: number;
  minRamGb: number;
  recRamGb: number;
  minRam: string;
  recRam: string;
  serverHost: string | null;
  serverPort: number;
  autoConnect: boolean;
  coverImageUrl: string | null;
  descriptionEn: string;
  descriptionKa: string;
  manifestUrl: string;
  manifestVersion: string;
  manifestUpdatedAt: string;
  fileCount: number;
  totalSizeBytes: number;
  displayOrder: number;
}

export async function GET() {
  const { siteUrl } = getPublicEnv();
  const { publicKey } = getLauncherSigningKeys();

  let modpacks: LauncherModpackEntry[] = [];
  let discordUrl = SITE_CONFIG.discordUrl;

  if (isSupabaseConfigured()) {
    try {
      const admin = createSupabaseAdminClient();

      // Pull live Discord invite from site_settings if configured
      const { data: discordSetting } = await admin
        .from("site_settings")
        .select("value")
        .eq("key", "discord_invite")
        .maybeSingle();
      if (discordSetting?.value && typeof discordSetting.value === "object") {
        const maybeUrl = (discordSetting.value as { url?: string }).url;
        if (maybeUrl && maybeUrl.startsWith("http")) {
          discordUrl = maybeUrl;
        }
      }

      const [{ data: servers }, { data: fileRows }] = await Promise.all([
        admin.from("servers").select("*"),
        admin
          .from("modpack_files")
          .select("server_id, size_bytes")
          .eq("is_active", true),
      ]);

      const statsByServer = new Map<string, { count: number; bytes: number }>();
      for (const f of fileRows || []) {
        const prev = statsByServer.get(f.server_id) || { count: 0, bytes: 0 };
        statsByServer.set(f.server_id, {
          count: prev.count + 1,
          bytes: prev.bytes + Number(f.size_bytes ?? 0),
        });
      }

      modpacks = (servers || [])
        .filter((s) => s.is_visible !== false && s.is_enabled !== false)
        .sort((a, b) => Number(a.display_order ?? 0) - Number(b.display_order ?? 0))
        .map((s) => {
          const fileStats = statsByServer.get(s.id) || { count: 0, bytes: 0 };
          const minRamGb = Number(s.min_ram_gb ?? 4);
          const recRamGb = Number(s.rec_ram_gb ?? 6);
          const dynamicManifestUrl = `${siteUrl}/api/v1/launcher/manifest/${s.id}`;
          return {
            id: s.id,
            name: s.name,
            modpack: s.modpack,
            modpackVersion: s.modpack_version || s.manifest_version || "1.0.0",
            version: s.version || "1.21.1",
            modloader: s.modloader || "NeoForge",
            loaderVersion: s.loader_version || null,
            status: (s.status || "online") as "online" | "offline" | "maintenance",
            isEnabled: s.is_enabled !== false,
            playersOnline: Number(s.players_online ?? 0),
            playersMax: Number(s.players_max ?? 150),
            tps: Number(s.tps ?? 20),
            minRamGb,
            recRamGb,
            minRam: `${minRamGb} GB`,
            recRam: `${recRamGb} GB`,
            serverHost: s.server_host || null,
            serverPort: Number(s.server_port ?? 25565),
            autoConnect: s.auto_connect !== false,
            coverImageUrl: s.cover_image_url || null,
            descriptionEn: s.description_en || "",
            descriptionKa: s.description_ka || "",
            manifestUrl: s.manifest_url?.trim() || dynamicManifestUrl,
            manifestVersion: s.manifest_version || s.modpack_version || "1.0.0",
            manifestUpdatedAt: s.manifest_updated_at || s.updated_at || new Date().toISOString(),
            fileCount: fileStats.count,
            totalSizeBytes: fileStats.bytes,
            displayOrder: Number(s.display_order ?? 0),
          };
        });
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
    discordUrl,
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
      manifestBase: `${siteUrl}/api/v1/launcher/manifest`,
    },
    modpacks,
    publicSigningKey: publicKey || null,
  });
}
