"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { requireStaffPermission } from "@/lib/auth/rbac";
import type { ActionResult } from "./notifications";

export type ModpackFileCategory =
  | "mod"
  | "config"
  | "resourcepack"
  | "shaderpack"
  | "library"
  | "asset"
  | "other";

export interface ModpackFileRecord {
  id: string;
  serverId: string;
  filePath: string;
  category: ModpackFileCategory;
  storagePath: string;
  fileUrl: string;
  sha256: string;
  sizeBytes: number;
  required: boolean;
  isActive: boolean;
  updatedAt: string;
}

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

function sanitizeRelativeFilePath(raw: string): string {
  return raw
    .replace(/\\/g, "/")
    .replace(/^\/+/, "")
    .split("/")
    .filter((seg) => seg && seg !== "." && seg !== "..")
    .join("/");
}

function bumpPatchVersion(version?: string | null): string {
  const base = (version || "1.0.0").trim();
  const match = base.match(/^(\d+)\.(\d+)\.(\d+)$/);
  if (!match) return `${base}.1`;
  return `${match[1]}.${match[2]}.${Number(match[3]) + 1}`;
}

function normalizeLoader(raw?: string | null): "neoforge" | "fabric" | "quilt" | "forge" | "vanilla" {
  const v = (raw || "neoforge").toLowerCase();
  if (v.includes("neoforge")) return "neoforge";
  if (v.includes("quilt")) return "quilt";
  if (v.includes("fabric")) return "fabric";
  if (v.includes("forge")) return "forge";
  return "vanilla";
}

/**
 * Automatically regenerates manifest.json from public.modpack_files,
 * uploads it to Supabase Storage at modpack-files/<serverId>/manifest.json,
 * and updates version, file count, total byte size, and timestamp on public.servers.
 */
async function regenerateAndPersistManifest(
  serverId: string,
  explicitVersion?: string
): Promise<{ manifestVersion: string; fileCount: number; totalSizeBytes: number; manifestStorageUrl: string | null }> {
  const admin = createSupabaseAdminClient();
  const [{ data: srv }, { data: files }] = await Promise.all([
    admin.from("servers").select("*").eq("id", serverId).maybeSingle(),
    admin
      .from("modpack_files")
      .select("file_path, category, file_url, sha256, size_bytes, required")
      .eq("server_id", serverId)
      .eq("is_active", true)
      .order("category", { ascending: true })
      .order("file_path", { ascending: true }),
  ]);

  const nextVersion = explicitVersion?.trim()
    ? explicitVersion.trim()
    : bumpPatchVersion(srv?.manifest_version || srv?.modpack_version || "1.0.0");

  const manifestFiles = (files || []).map((f) => ({
    path: f.file_path,
    url: f.file_url,
    sha256: f.sha256,
    size: Number(f.size_bytes ?? 0),
    category: f.category || "other",
    required: f.required !== false,
  }));

  const fileCount = manifestFiles.length;
  const totalSizeBytes = manifestFiles.reduce((sum, f) => sum + f.size, 0);
  const nowIso = new Date().toISOString();

  const manifestObj = {
    serverId,
    name: srv?.name || serverId,
    modpack: srv?.modpack || serverId,
    version: nextVersion,
    modpackVersion: nextVersion,
    mcVersion: srv?.version || "1.21.1",
    loader: normalizeLoader(srv?.modloader),
    loaderVersion: srv?.loader_version || null,
    mainClass: srv?.main_class || null,
    autoConnect: srv?.auto_connect !== false,
    minRamGb: Number(srv?.min_ram_gb ?? 4),
    recRamGb: Number(srv?.rec_ram_gb ?? 6),
    updatedAt: nowIso,
    fileCount,
    totalSizeBytes,
    files: manifestFiles,
    protectedPaths: PROTECTED_PLAYER_PATHS,
  };

  let manifestStorageUrl: string | null = null;
  try {
    const manifestBuffer = Buffer.from(JSON.stringify(manifestObj, null, 2), "utf-8");
    const storagePath = `${serverId}/manifest.json`;
    const { error: upErr } = await admin.storage
      .from("modpack-files")
      .upload(storagePath, manifestBuffer, {
        upsert: true,
        contentType: "application/json",
      });
    if (!upErr) {
      const { data: pub } = admin.storage.from("modpack-files").getPublicUrl(storagePath);
      manifestStorageUrl = pub?.publicUrl || null;
    }
  } catch {
    // Non-fatal: dynamic API endpoint /api/v1/launcher/manifest/[serverId] always serves fresh JSON
  }

  await admin
    .from("servers")
    .update({
      manifest_version: nextVersion,
      modpack_version: nextVersion,
      manifest_updated_at: nowIso,
      manifest_file_count: fileCount,
      manifest_total_bytes: totalSizeBytes,
      updated_at: nowIso,
    })
    .eq("id", serverId);

  return { manifestVersion: nextVersion, fileCount, totalSizeBytes, manifestStorageUrl };
}

export async function listModpackFilesAction(
  serverId: string
): Promise<ActionResult<ModpackFileRecord[]>> {
  const guard = await requireStaffPermission("servers.manage");
  if (!guard.ok) return { ok: false, code: guard.code, message: guard.message };

  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from("modpack_files")
    .select("*")
    .eq("server_id", serverId)
    .order("category", { ascending: true })
    .order("file_path", { ascending: true });

  if (error) return { ok: false, code: "DB_ERROR", message: error.message };

  return {
    ok: true,
    data: (data || []).map((f) => ({
      id: f.id,
      serverId: f.server_id,
      filePath: f.file_path,
      category: (f.category || "other") as ModpackFileCategory,
      storagePath: f.storage_path,
      fileUrl: f.file_url,
      sha256: f.sha256,
      sizeBytes: Number(f.size_bytes ?? 0),
      required: f.required !== false,
      isActive: f.is_active !== false,
      updatedAt: f.updated_at || f.created_at,
    })),
  };
}

export async function registerModpackFileAction(input: {
  serverId: string;
  filePath: string;
  category: ModpackFileCategory;
  storagePath: string;
  fileUrl: string;
  sha256: string;
  sizeBytes: number;
  required?: boolean;
  skipManifestBump?: boolean;
}): Promise<ActionResult<{ manifestVersion: string; fileCount?: number; totalSizeBytes?: number }>> {
  const guard = await requireStaffPermission("servers.manage");
  if (!guard.ok) return { ok: false, code: guard.code, message: guard.message };

  const safePath = sanitizeRelativeFilePath(input.filePath);
  if (!safePath || !input.serverId.trim()) {
    return { ok: false, code: "VALIDATION_ERROR", message: "Invalid server ID or file path." };
  }
  if (!/^[a-fA-F0-9]{64}$/.test(input.sha256.trim())) {
    return { ok: false, code: "VALIDATION_ERROR", message: "Invalid SHA-256 checksum." };
  }

  const admin = createSupabaseAdminClient();
  const { error } = await admin.from("modpack_files").upsert(
    {
      server_id: input.serverId.trim(),
      file_path: safePath,
      category: input.category,
      storage_path: input.storagePath.trim(),
      file_url: input.fileUrl.trim(),
      sha256: input.sha256.trim().toLowerCase(),
      size_bytes: Math.max(0, Math.round(input.sizeBytes)),
      required: input.required !== false,
      is_active: true,
      uploaded_by: guard.userId,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "server_id,file_path" }
  );

  if (error) return { ok: false, code: "DB_ERROR", message: error.message };

  if (input.skipManifestBump) {
    return { ok: true, data: { manifestVersion: "" } };
  }

  const regen = await regenerateAndPersistManifest(input.serverId.trim());

  await admin.from("audit_logs").insert({
    user_id: guard.userId,
    actor: guard.username,
    action: "modpack.file_uploaded",
    target_type: "server",
    target_id: input.serverId.trim(),
    details: { filePath: safePath, category: input.category, sizeBytes: input.sizeBytes, manifestVersion: regen.manifestVersion },
  });

  revalidatePath(`/api/v1/launcher/manifest/${input.serverId.trim()}`);
  revalidatePath("/api/v1/launcher/config");
  return { ok: true, data: regen };
}

/**
 * Registers a batch of extracted ZIP modpack files in one DB upsert and
 * regenerates manifest.json + bumps version once at the end.
 */

export async function registerModpackFilesBatchAction(input: {
  serverId: string;
  files: Array<{
    filePath: string;
    category: ModpackFileCategory;
    storagePath: string;
    fileUrl: string;
    sha256: string;
    sizeBytes: number;
    required?: boolean;
  }>;
}): Promise<ActionResult<{ registered: number }>> {
  const guard = await requireStaffPermission("servers.manage");
  if (!guard.ok) return { ok: false, code: guard.code, message: guard.message };

  const cleanId = input.serverId.trim();
  if (!cleanId || !Array.isArray(input.files) || input.files.length === 0) {
    return { ok: false, code: "VALIDATION_ERROR", message: "No valid files provided for batch registration." };
  }

  const nowIso = new Date().toISOString();
  const rows = [];
  for (const f of input.files) {
    const safePath = sanitizeRelativeFilePath(f.filePath);
    if (!safePath || !/^[a-fA-F0-9]{64}$/.test(f.sha256.trim())) continue;
    rows.push({
      server_id: cleanId,
      file_path: safePath,
      category: f.category,
      storage_path: f.storagePath.trim(),
      file_url: f.fileUrl.trim(),
      sha256: f.sha256.trim().toLowerCase(),
      size_bytes: Math.max(0, Math.round(f.sizeBytes)),
      required: f.required !== false,
      is_active: true,
      uploaded_by: guard.userId,
      updated_at: nowIso,
    });
  }

  if (rows.length === 0) {
    return { ok: false, code: "VALIDATION_ERROR", message: "No files passed path/SHA-256 validation." };
  }

  const admin = createSupabaseAdminClient();
  const CHUNK_SIZE = 50;
  for (let i = 0; i < rows.length; i += CHUNK_SIZE) {
    const chunk = rows.slice(i, i + CHUNK_SIZE);
    const { error } = await admin
      .from("modpack_files")
      .upsert(chunk, { onConflict: "server_id,file_path" });
    if (error) {
      return {
        ok: false,
        code: "DB_ERROR",
        message: `Database error registering modpack files (batch ${Math.floor(i / CHUNK_SIZE) + 1}): ${error.message}`,
      };
    }
  }

  return { ok: true, data: { registered: rows.length } };
}

export async function finalizeModpackBatchAction(input: {
  serverId: string;
  explicitVersion?: string;
  replaceExisting?: boolean;
  uploadedPaths?: string[];
}): Promise<ActionResult<{ manifestVersion: string; fileCount: number; totalSizeBytes: number; manifestStorageUrl: string | null }>> {
  const guard = await requireStaffPermission("servers.manage");
  if (!guard.ok) return { ok: false, code: guard.code, message: guard.message };

  const admin = createSupabaseAdminClient();
  const cleanId = input.serverId.trim();

  // Optional clean replace: remove files no longer present in the new ZIP archive
  if (input.replaceExisting && Array.isArray(input.uploadedPaths) && input.uploadedPaths.length > 0) {
    const keepSet = new Set(input.uploadedPaths.map(sanitizeRelativeFilePath));
    const { data: currentRows } = await admin
      .from("modpack_files")
      .select("id, file_path, storage_path")
      .eq("server_id", cleanId);

    const stale = (currentRows || []).filter((r) => !keepSet.has(sanitizeRelativeFilePath(r.file_path)));
    if (stale.length > 0) {
      const storageToRemove = stale.map((r) => r.storage_path).filter(Boolean);
      if (storageToRemove.length > 0) {
        await admin.storage.from("modpack-files").remove(storageToRemove);
      }
      await admin
        .from("modpack_files")
        .delete()
        .in("id", stale.map((r) => r.id));
    }
  }

  const regen = await regenerateAndPersistManifest(cleanId, input.explicitVersion);

  await admin.from("audit_logs").insert({
    user_id: guard.userId,
    actor: guard.username,
    action: "modpack.zip_published",
    target_type: "server",
    target_id: cleanId,
    details: {
      manifestVersion: regen.manifestVersion,
      fileCount: regen.fileCount,
      totalSizeBytes: regen.totalSizeBytes,
      replaceExisting: Boolean(input.replaceExisting),
    },
  });

  revalidatePath(`/api/v1/launcher/manifest/${cleanId}`);
  revalidatePath("/api/v1/launcher/config");
  return { ok: true, data: regen };
}

export async function deleteModpackFileAction(
  fileId: string
): Promise<ActionResult<{ manifestVersion: string; fileCount: number; totalSizeBytes: number }>> {
  const guard = await requireStaffPermission("servers.manage");
  if (!guard.ok) return { ok: false, code: guard.code, message: guard.message };

  const admin = createSupabaseAdminClient();
  const { data: existing, error: fetchErr } = await admin
    .from("modpack_files")
    .select("id, server_id, file_path, storage_path")
    .eq("id", fileId)
    .maybeSingle();

  if (fetchErr || !existing) {
    return { ok: false, code: "NOT_FOUND", message: fetchErr?.message || "File not found." };
  }

  if (existing.storage_path) {
    await admin.storage.from("modpack-files").remove([existing.storage_path]);
  }

  const { error: delErr } = await admin.from("modpack_files").delete().eq("id", fileId);
  if (delErr) return { ok: false, code: "DB_ERROR", message: delErr.message };

  const regen = await regenerateAndPersistManifest(existing.server_id);

  await admin.from("audit_logs").insert({
    user_id: guard.userId,
    actor: guard.username,
    action: "modpack.file_deleted",
    target_type: "server",
    target_id: existing.server_id,
    details: { filePath: existing.file_path, manifestVersion: regen.manifestVersion },
  });

  revalidatePath(`/api/v1/launcher/manifest/${existing.server_id}`);
  revalidatePath("/api/v1/launcher/config");
  return { ok: true, data: regen };
}

export async function bumpModpackVersionAction(
  serverId: string,
  newVersion?: string
): Promise<ActionResult<{ manifestVersion: string; fileCount: number; totalSizeBytes: number }>> {
  const guard = await requireStaffPermission("servers.manage");
  if (!guard.ok) return { ok: false, code: guard.code, message: guard.message };

  const regen = await regenerateAndPersistManifest(serverId, newVersion);
  revalidatePath(`/api/v1/launcher/manifest/${serverId}`);
  revalidatePath("/api/v1/launcher/config");
  return { ok: true, data: regen };
}

export async function toggleServerEnabledAction(
  serverId: string,
  isEnabled: boolean
): Promise<ActionResult> {
  const guard = await requireStaffPermission("servers.manage");
  if (!guard.ok) return { ok: false, code: guard.code, message: guard.message };

  const admin = createSupabaseAdminClient();
  const { error } = await admin
    .from("servers")
    .update({ is_enabled: isEnabled, updated_at: new Date().toISOString() })
    .eq("id", serverId);

  if (error) return { ok: false, code: "DB_ERROR", message: error.message };

  await admin.from("audit_logs").insert({
    user_id: guard.userId,
    actor: guard.username,
    action: isEnabled ? "server.enabled" : "server.disabled",
    target_type: "server",
    target_id: serverId,
  });

  revalidatePath("/servers");
  revalidatePath("/");
  revalidatePath("/api/v1/servers");
  revalidatePath("/api/v1/launcher/config");
  return { ok: true };
}


export async function saveDirectArchiveUrlAction(input: {
  serverId: string;
  archiveUrl: string;
  version?: string;
}): Promise<ActionResult<{ archiveUrl: string | null; version: string }>> {
  const guard = await requireStaffPermission("servers.manage");
  if (!guard.ok) return { ok: false, code: guard.code, message: guard.message };

  const serverId = input.serverId.trim();
  const cleanUrl = (input.archiveUrl || "").trim();
  if (!serverId) {
    return { ok: false, code: "VALIDATION_ERROR", message: "Server ID is required." };
  }

  if (cleanUrl) {
    try {
      const parsed = new URL(cleanUrl);
      if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
        return { ok: false, code: "VALIDATION_ERROR", message: "Archive URL must start with https:// or http://." };
      }
    } catch {
      return { ok: false, code: "VALIDATION_ERROR", message: "Please enter a valid direct ZIP URL." };
    }
  }

  const admin = createSupabaseAdminClient();
  const { data: srv } = await admin
    .from("servers")
    .select("manifest_version, modpack_version")
    .eq("id", serverId)
    .maybeSingle();

  const nextVersion = input.version?.trim()
    ? input.version.trim()
    : bumpPatchVersion(srv?.manifest_version || srv?.modpack_version || "1.0.0");
  const nowIso = new Date().toISOString();

  const { error } = await admin
    .from("servers")
    .update({
      external_archive_url: cleanUrl || null,
      storage_provider: cleanUrl ? "external" : "supabase",
      manifest_version: nextVersion,
      modpack_version: nextVersion,
      manifest_updated_at: nowIso,
      updated_at: nowIso,
    })
    .eq("id", serverId);

  if (error) return { ok: false, code: "DB_ERROR", message: error.message };

  await admin.from("audit_logs").insert({
    user_id: guard.userId,
    actor: guard.username,
    action: "modpack.archive_url_updated",
    target_type: "server",
    target_id: serverId,
    details: { archiveUrl: cleanUrl || null, version: nextVersion },
  });

  revalidatePath("/dashboard");
  revalidatePath("/servers");
  revalidatePath(`/servers/${serverId}`);

  return { ok: true, data: { archiveUrl: cleanUrl || null, version: nextVersion } };
}
