import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/env";

export const dynamic = "force-dynamic";
export const revalidate = 0;

/**
 * Public server listing endpoint.
 * STRICT PRIVACY: never returns server_host, server_port, query_port,
 * plugin_api_url, or plugin_api_token.
 */
export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { ok: false, error: { message: "Database not configured." } },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }

  try {
    const admin = createSupabaseAdminClient();
    const { data, error } = await admin.from("servers").select(
      "id, name, modpack, modpack_version, version, detected_version, modloader, status, players_online, players_max, latency_ms, motd, online_players_list, last_queried_at, tps, manifest_url, manifest_version, manifest_updated_at, manifest_file_count, manifest_total_bytes, cover_image_url, description_ka, description_en, is_visible, is_enabled, display_order"
    );
    if (error) {
      return NextResponse.json(
        { ok: false, error: { message: error.message } },
        { status: 500, headers: { "Cache-Control": "no-store" } }
      );
    }

    const visible = (data || [])
      .filter((s) => s.is_visible !== false)
      .sort((a, b) => Number(a.display_order ?? 0) - Number(b.display_order ?? 0))
      .map((s) => ({
        id: s.id,
        name: s.name,
        modpack: s.modpack,
        modpackVersion: s.modpack_version || s.manifest_version || "1.0.0",
        version: s.detected_version || s.version,
        modloader: s.modloader || "NeoForge",
        status: s.status || "online",
        isEnabled: s.is_enabled !== false,
        playersOnline: Number(s.players_online ?? 0),
        playersMax: Number(s.players_max ?? 150),
        latencyMs: typeof s.latency_ms === "number" ? s.latency_ms : null,
        motd: s.motd || null,
        onlinePlayers: Array.isArray(s.online_players_list) ? s.online_players_list : [],
        lastQueriedAt: s.last_queried_at || null,
        tps: Number(s.tps ?? 20),
        manifestUrl: s.manifest_url || null,
        manifestVersion: s.manifest_version || s.modpack_version || "1.0.0",
        manifestUpdatedAt: s.manifest_updated_at || null,
        manifestFileCount: Number(s.manifest_file_count ?? 0),
        manifestTotalBytes: Number(s.manifest_total_bytes ?? 0),
        coverImageUrl: s.cover_image_url || null,
        descriptionKa: s.description_ka || "",
        descriptionEn: s.description_en || "",
      }));

    return NextResponse.json(
      { ok: true, data: visible },
      { status: 200, headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: { message: err instanceof Error ? err.message : "Failed to load servers" } },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
