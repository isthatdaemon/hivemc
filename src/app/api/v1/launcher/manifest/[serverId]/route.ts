import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/env";

export const dynamic = "force-dynamic";
export const revalidate = 0;

/**
 * Player-local files and directories that the launcher must NEVER overwrite
 * or delete during modpack updates.
 */
const PROTECTED_PLAYER_PATHS = [
  "options.txt",
  "optionsof.txt",
  "optionsshaders.txt",
  "servers.dat",
  "screenshots",
  "saves",
  "logs",
  "crash-reports",
  "config/jei/bookmarks.ini",
  "journeymap/data",
  "xaero",
];

function normalizeLoader(raw?: string | null): "neoforge" | "fabric" | "quilt" | "forge" | "vanilla" {
  const v = (raw || "neoforge").toLowerCase();
  if (v.includes("neoforge")) return "neoforge";
  if (v.includes("quilt")) return "quilt";
  if (v.includes("fabric")) return "fabric";
  if (v.includes("forge")) return "forge";
  return "vanilla";
}

export async function GET(
  _req: Request,
  context: { params: Promise<{ serverId: string }> }
) {
  const { serverId } = await context.params;
  const cleanId = (serverId || "").trim().toLowerCase().replace(/[^a-z0-9_-]/g, "");
  if (!cleanId) {
    return NextResponse.json(
      { error: "Invalid server ID" },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  }

  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Backend database is not configured" },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }

  try {
    const admin = createSupabaseAdminClient();
    const { data: server, error: serverErr } = await admin
      .from("servers")
      .select("*")
      .eq("id", cleanId)
      .maybeSingle();

    if (serverErr) {
      return NextResponse.json(
        { error: serverErr.message },
        { status: 500, headers: { "Cache-Control": "no-store" } }
      );
    }

    if (!server) {
      return NextResponse.json(
        { error: `Server "${cleanId}" not found` },
        { status: 404, headers: { "Cache-Control": "no-store" } }
      );
    }

    const { data: files, error: filesErr } = await admin
      .from("modpack_files")
      .select("id, file_path, category, file_url, sha256, size_bytes, required, updated_at")
      .eq("server_id", cleanId)
      .eq("is_active", true)
      .order("category", { ascending: true })
      .order("file_path", { ascending: true });

    if (filesErr) {
      return NextResponse.json(
        { error: filesErr.message },
        { status: 500, headers: { "Cache-Control": "no-store" } }
      );
    }

    const manifestFiles = (files || []).map((f) => ({
      path: f.file_path,
      url: f.file_url,
      sha256: f.sha256,
      size: Number(f.size_bytes ?? 0),
      category: f.category || "other",
      required: f.required !== false,
    }));

    const totalSizeBytes = manifestFiles.reduce((sum, f) => sum + f.size, 0);

    const manifest = {
      serverId: server.id,
      name: server.name,
      modpack: server.modpack,
      version: server.manifest_version || server.modpack_version || "1.0.0",
      modpackVersion: server.modpack_version || server.manifest_version || "1.0.0",
      mcVersion: server.version || "1.21.1",
      loader: normalizeLoader(server.modloader),
      loaderVersion: server.loader_version || null,
      mainClass: server.main_class || null,
      // Raw backend IP/port are kept strictly private in server_private_configs.
      autoConnect: server.auto_connect !== false,
      minRamGb: Number(server.min_ram_gb ?? 4),
      recRamGb: Number(server.rec_ram_gb ?? 6),
      isEnabled: server.is_enabled !== false,
      status: server.status || "online",
      updatedAt: server.manifest_updated_at || server.updated_at || new Date().toISOString(),
      archiveUrl: server.external_archive_url || null,
      totalSizeBytes,
      files: manifestFiles,
      protectedPaths: PROTECTED_PLAYER_PATHS,
    };

    return NextResponse.json(manifest, {
      status: 200,
      headers: {
        "Cache-Control": "no-store, max-age=0",
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to generate manifest";
    return NextResponse.json(
      { error: message },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
