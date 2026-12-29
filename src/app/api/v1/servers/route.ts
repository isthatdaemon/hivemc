import { NextResponse } from "next/server";
import { isSupabaseConfigured } from "@/lib/env";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";
export const revalidate = 0;

/**
 * Public servers endpoint — NEVER exposes private connection details (server_host).
 * Returns only visible servers ordered by display_order with Cache-Control: no-store.
 */
export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ ok: false, data: [] }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }

  try {
    const admin = createSupabaseAdminClient();
    const { data, error } = await admin.from("servers").select(
      "id, name, modpack, version, modloader, status, players_online, players_max, tps, manifest_url, cover_image_url, description_ka, description_en, description_ru, is_visible, display_order"
    );
    if (error) {
      return NextResponse.json({ ok: false, error: { message: error.message } }, { status: 500, headers: { "Cache-Control": "no-store" } });
    }

    const visible = (data || [])
      .filter((s) => s.is_visible !== false)
      .sort((a, b) => Number(a.display_order ?? 0) - Number(b.display_order ?? 0))
      .map((s) => ({
        id: s.id,
        name: s.name,
        modpack: s.modpack,
        version: s.version,
        modloader: s.modloader || "NeoForge",
        status: s.status || "online",
        playersOnline: Number(s.players_online ?? 0),
        playersMax: Number(s.players_max ?? 150),
        tps: Number(s.tps ?? 20),
        manifestUrl: s.manifest_url || null,
        coverImageUrl: s.cover_image_url || null,
        descriptionKa: s.description_ka || "",
        descriptionEn: s.description_en || "",
        descriptionRu: s.description_ru || "",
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
