import { apiSuccess } from "@/lib/api/response";
import { getPublicEnv, getLauncherSigningKeys } from "@/lib/env";
import { SERVERS, SITE_CONFIG } from "@/data/mockData";

export async function GET() {
  const { siteUrl } = getPublicEnv();
  const { publicKey } = getLauncherSigningKeys();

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
    modpacks: SERVERS.map((s) => ({
      id: s.id,
      name: s.name,
      modpack: s.modpack,
      version: s.version,
      minRam: s.minRam,
      recRam: s.recRam,
    })),
    publicSigningKey: publicKey || null,
  });
}
