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
  latencyMs: number | null;
  motd: string | null;
  onlinePlayers: Array<{ name: string; uuid?: string; avatarUrl: string }>;
  tps: number;
  minRamGb: number;
  recRamGb: number;
  minRam: string;
  recRam: string;
  // NOTE: Raw backend IP/port/query credentials are NEVER returned here.
  // Only an optional public proxy endpoint is exposed if configured by admins.
  proxyConnectAddress: string | null;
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

      const [{ data: discordSetting }, { data: servers }, { data: fileRows }, { data: privConfigs }] =
        await Promise.all([
          admin.from("site_settings").select("value").eq("key", "discord_invite").maybeSingle(),
          admin.from("servers").select("*"),
          admin.from("modpack_files").select("server_id, size_bytes").eq("is_active", true),
          admin.from("server_private_configs").select("server_id, proxy_connect_address"),
        ]);

      if (discordSetting?.value && typeof discordSetting.value === "object") {
        const maybeUrl = (discordSetting.value as { url?: string }).url;
        if (maybeUrl && maybeUrl.startsWith("http")) {
          discordUrl = maybeUrl;
        }
      }

      const proxyMap = new Map(
        (privConfigs || []).map((c) => [c.server_id as string, (c.proxy_connect_address as string | null) || null])
      );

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
          const fileStats = statsByServer.get(s.id) || {
            count: Number(s.manifest_file_count ?? 0),
            bytes: Number(s.manifest_total_bytes ?? 0),
          };
          const minRamGb = Number(s.min_ram_gb ?? 4);
          const recRamGb = Number(s.rec_ram_gb ?? 6);
          const dynamicManifestUrl = `${siteUrl}/api/v1/launcher/manifest/${s.id}`;
          return {
            id: s.id,
            name: s.name,
            modpack: s.modpack,
            modpackVersion: s.modpack_version || s.manifest_version || "1.0.0",
            version: s.detected_version || s.version || "1.21.1",
            modloader: s.modloader || "NeoForge",
            loaderVersion: s.loader_version || null,
            status: (s.status || "online") as "online" | "offline" | "maintenance",
            isEnabled: s.is_enabled !== false,
            playersOnline: Number(s.players_online ?? 0),
            playersMax: Number(s.players_max ?? 150),
            latencyMs: typeof s.latency_ms === "number" ? s.latency_ms : null,
            motd: s.motd || null,
            onlinePlayers: Array.isArray(s.online_players_list) ? s.online_players_list : [],
            tps: Number(s.tps ?? 20),
            minRamGb,
            recRamGb,
            minRam: `${minRamGb} GB`,
            recRam: `${recRamGb} GB`,
            proxyConnectAddress: proxyMap.get(s.id) || null,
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
    minLauncherVersion: "3.0.0",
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
      serverStatus: `${siteUrl}/api/v1/servers/status`,
      manifestBase: `${siteUrl}/api/v1/launcher/manifest`,
    },
    modpacks,
    publicSigningKey: publicKey || null,
  });
}
