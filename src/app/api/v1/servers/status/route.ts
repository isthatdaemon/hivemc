import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/env";
import { queryMinecraftServer, type OnlinePlayerEntry } from "@/lib/minecraft/serverStatus";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const CACHE_TTL_MS = 20_000;

export interface PublicLiveServerStatus {
  id: string;
  name: string;
  online: boolean;
  status: "online" | "offline" | "maintenance";
  playersOnline: number;
  playersMax: number;
  onlinePlayers: OnlinePlayerEntry[];
  latencyMs: number | null;
  version: string | null;
  motd: string | null;
  lastQueriedAt: string | null;
}

export async function GET(req: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { ok: false, error: { message: "Database not configured." } },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }

  const url = new URL(req.url);
  const targetServerId = url.searchParams.get("serverId")?.trim().toLowerCase() || null;
  const forceRefresh = url.searchParams.get("force") === "1";

  try {
    const admin = createSupabaseAdminClient();
    let serverQuery = admin
      .from("servers")
      .select(
        "id, name, status, version, players_online, players_max, latency_ms, detected_version, motd, online_players_list, last_queried_at, is_visible, is_enabled, display_order"
      );

    if (targetServerId) {
      serverQuery = serverQuery.eq("id", targetServerId);
    }

    const [{ data: servers, error: sErr }, { data: privConfigs }] = await Promise.all([
      serverQuery,
      admin
        .from("server_private_configs")
        .select("server_id, server_host, server_port, query_enabled, query_port, query_mode, plugin_api_url, plugin_api_token"),
    ]);

    if (sErr) {
      return NextResponse.json(
        { ok: false, error: { message: sErr.message } },
        { status: 500, headers: { "Cache-Control": "no-store" } }
      );
    }

    const privMap = new Map(
      (privConfigs || []).map((c) => [c.server_id as string, c])
    );

    const visibleServers = (servers || [])
      .filter((s) => (targetServerId ? true : s.is_visible !== false))
      .sort((a, b) => Number(a.display_order ?? 0) - Number(b.display_order ?? 0));

    const now = Date.now();
    const results: PublicLiveServerStatus[] = await Promise.all(
      visibleServers.map(async (srv) => {
        const lastTs = srv.last_queried_at ? new Date(srv.last_queried_at).getTime() : 0;
        const priv = privMap.get(srv.id);
        const canQuery = Boolean(
          priv &&
            priv.query_enabled !== false &&
            (priv.server_host || (priv.query_mode === "plugin_api" && priv.plugin_api_url))
        );

        // Return cached snapshot if still fresh and not forced
        if (!forceRefresh && (!canQuery || now - lastTs < CACHE_TTL_MS)) {
          const cachedPlayers = Array.isArray(srv.online_players_list)
            ? (srv.online_players_list as OnlinePlayerEntry[])
            : [];
          return {
            id: srv.id,
            name: srv.name,
            online: srv.status === "online",
            status: (srv.status || "offline") as "online" | "offline" | "maintenance",
            playersOnline: Number(srv.players_online ?? 0),
            playersMax: Number(srv.players_max ?? 0),
            onlinePlayers: cachedPlayers,
            latencyMs: typeof srv.latency_ms === "number" ? srv.latency_ms : null,
            version: srv.detected_version || srv.version || null,
            motd: srv.motd || null,
            lastQueriedAt: srv.last_queried_at || null,
          };
        }

        // Perform live server-side query using protected credentials
        const live = await queryMinecraftServer({
          serverHost: priv?.server_host,
          serverPort: priv?.server_port,
          queryEnabled: priv?.query_enabled,
          queryPort: priv?.query_port,
          queryMode: priv?.query_mode,
          pluginApiUrl: priv?.plugin_api_url,
          pluginApiToken: priv?.plugin_api_token,
        });

        const nextStatus: "online" | "offline" | "maintenance" =
          srv.status === "maintenance"
            ? "maintenance"
            : live.online
            ? "online"
            : "offline";

        // Update cached telemetry on public.servers (never stores IP/port/token!)
        await admin
          .from("servers")
          .update({
            status: nextStatus,
            players_online: live.online ? live.playersOnline : 0,
            players_max: live.online && live.playersMax > 0 ? live.playersMax : srv.players_max,
            latency_ms: live.latencyMs,
            detected_version: live.version || srv.detected_version || srv.version,
            motd: live.motd,
            online_players_list: live.online ? live.onlinePlayers : [],
            last_queried_at: live.queriedAt,
          })
          .eq("id", srv.id);

        return {
          id: srv.id,
          name: srv.name,
          online: live.online,
          status: nextStatus,
          playersOnline: live.online ? live.playersOnline : 0,
          playersMax: live.online && live.playersMax > 0 ? live.playersMax : Number(srv.players_max ?? 0),
          onlinePlayers: live.online ? live.onlinePlayers : [],
          latencyMs: live.latencyMs,
          version: live.version || srv.version || null,
          motd: live.motd || null,
          lastQueriedAt: live.queriedAt,
        };
      })
    );

    return NextResponse.json(
      { ok: true, data: results },
      { status: 200, headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: { message: err instanceof Error ? err.message : "Query failed" } },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
