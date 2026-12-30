import { NextResponse } from "next/server";
import { isSupabaseConfigured } from "@/lib/env";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getDiscordInviteSetting } from "@/actions/siteSettings";

export const dynamic = "force-dynamic";
export const revalidate = 0;

interface DiscordStatsCache {
  url: string;
  at: number;
  memberCount: number | null;
  onlineCount: number | null;
  guildName: string | null;
  expired: boolean;
  error: string | null;
}

let discordCache: DiscordStatsCache | null = null;
const DISCORD_TTL_MS = 60_000;

function extractInviteCode(url: string): string | null {
  try {
    const u = new URL(url);
    if (u.hostname.endsWith("discord.gg")) {
      return u.pathname.replace(/^\/+/, "").split("/")[0] || null;
    }
    const match = u.pathname.match(/\/invite\/([A-Za-z0-9_-]+)/);
    return match?.[1] || null;
  } catch {
    return null;
  }
}

async function fetchDiscordStats(url: string, guildId: string | null): Promise<DiscordStatsCache> {
  if (discordCache && discordCache.url === url && Date.now() - discordCache.at < DISCORD_TTL_MS) {
    return discordCache;
  }

  const botToken = process.env.DISCORD_BOT_TOKEN;
  // Prefer authenticated guild counts when server-side bot token + guildId are configured
  if (botToken && guildId) {
    try {
      const r = await fetch(`https://discord.com/api/v10/guilds/${guildId}?with_counts=true`, {
        headers: { Authorization: `Bot ${botToken}` },
        cache: "no-store",
      });
      if (r.ok) {
        const g = await r.json();
        const entry: DiscordStatsCache = {
          url,
          at: Date.now(),
          memberCount: typeof g.approximate_member_count === "number" ? g.approximate_member_count : null,
          onlineCount: typeof g.approximate_presence_count === "number" ? g.approximate_presence_count : null,
          guildName: typeof g.name === "string" ? g.name : null,
          expired: false,
          error: null,
        };
        discordCache = entry;
        return entry;
      }
    } catch {
      // fall through to public invite lookup
    }
  }

  const code = extractInviteCode(url);
  if (!code) {
    return {
      url,
      at: Date.now(),
      memberCount: null,
      onlineCount: null,
      guildName: null,
      expired: true,
      error: "Invalid Discord invite link",
    };
  }

  try {
    const res = await fetch(`https://discord.com/api/v10/invites/${encodeURIComponent(code)}?with_counts=true`, {
      cache: "no-store",
    });

    if (res.status === 404) {
      const entry: DiscordStatsCache = {
        url,
        at: Date.now(),
        memberCount: null,
        onlineCount: null,
        guildName: null,
        expired: true,
        error: "Discord invitation has expired",
      };
      discordCache = entry;
      return entry;
    }

    if (!res.ok) {
      return {
        url,
        at: Date.now(),
        memberCount: null,
        onlineCount: null,
        guildName: null,
        expired: false,
        error: `Discord API status ${res.status}`,
      };
    }

    const data = await res.json();
    const entry: DiscordStatsCache = {
      url,
      at: Date.now(),
      memberCount: typeof data.approximate_member_count === "number" ? data.approximate_member_count : null,
      onlineCount: typeof data.approximate_presence_count === "number" ? data.approximate_presence_count : null,
      guildName: typeof data.guild?.name === "string" ? data.guild.name : null,
      expired: false,
      error: null,
    };
    discordCache = entry;
    return entry;
  } catch (err) {
    return {
      url,
      at: Date.now(),
      memberCount: null,
      onlineCount: null,
      guildName: null,
      expired: false,
      error: err instanceof Error ? err.message : "Discord API unavailable",
    };
  }
}

export async function GET() {
  const { url: discordUrl, guildId } = await getDiscordInviteSetting();
  let registeredPlayers = 0;
  let onlinePlayers = 0;
  let serverCount = 0;

  if (isSupabaseConfigured()) {
    try {
      const admin = createSupabaseAdminClient();
      const [countRpc, serversRes] = await Promise.all([
        admin.rpc("get_public_player_count"),
        admin.from("servers").select("status, players_online, is_visible"),
      ]);

      if (!countRpc.error && typeof countRpc.data === "number") {
        registeredPlayers = countRpc.data;
      } else if (!countRpc.error && typeof countRpc.data === "string") {
        registeredPlayers = Number(countRpc.data) || 0;
      } else {
        const fallback = await admin.from("profiles").select("id", { count: "exact", head: true });
        registeredPlayers = fallback.count ?? 0;
      }

      const visibleServers = (serversRes.data || []).filter((s) => s.is_visible !== false);
      serverCount = visibleServers.length;
      onlinePlayers = visibleServers.reduce(
        (sum, s) => sum + (s.status === "online" ? Number(s.players_online ?? 0) : 0),
        0
      );
    } catch {
      // leave zero rather than fabricating mock stats
    }
  }

  const discord = await fetchDiscordStats(discordUrl, guildId);

  return NextResponse.json(
    {
      ok: true,
      data: {
        registeredPlayers,
        onlinePlayers,
        serverCount,
        discord: {
          url: discord.url,
          memberCount: discord.memberCount,
          onlineCount: discord.onlineCount,
          guildName: discord.guildName,
          expired: discord.expired,
          error: discord.error,
        },
      },
    },
    { status: 200, headers: { "Cache-Control": "no-store, max-age=0" } }
  );
}
