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

function sanitizeRelativeFilePath(raw: string): string {
  const cleaned = raw
    .replace(/\\/g, "/")
    .replace(/^\/+/, "")
    .split("/")
    .filter((seg) => seg && seg !== "." && seg !== "..")
    .join("/");
  return cleaned;
}

function bumpPatchVersion(version?: string | null): string {
  const base = (version || "1.0.0").trim();
  const match = base.match(/^(\d+)\.(\d+)\.(\d+)$/);
  if (!match) return `${base}.1`;
  return `${match[1]}.${match[2]}.${Number(match[3]) + 1}`;
}

async function touchServerManifest(serverId: string, explicitVersion?: string): Promise<string> {
  const admin = createSupabaseAdminClient();
  const { data: srv } = await admin
    .from("servers")
    .select("manifest_version, modpack_version")
    .eq("id", serverId)
    .maybeSingle();

  const nextVersion = explicitVersion?.trim()
    ? explicitVersion.trim()
    : bumpPatchVersion(srv?.manifest_version || srv?.modpack_version || "1.0.0");

  await admin
    .from("servers")
    .update({
      manifest_version: nextVersion,
      modpack_version: nextVersion,
      manifest_updated_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq("id", serverId);

  return nextVersion;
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
}): Promise<ActionResult<{ manifestVersion: string }>> {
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

  const manifestVersion = await touchServerManifest(input.serverId.trim());

  await admin.from("audit_logs").insert({
    user_id: guard.userId,
    actor: guard.username,
    action: "modpack.file_uploaded",
    target_type: "server",
    target_id: input.serverId.trim(),
    details: { filePath: safePath, category: input.category, sizeBytes: input.sizeBytes, manifestVersion },
  });

  revalidatePath(`/api/v1/launcher/manifest/${input.serverId.trim()}`);
  revalidatePath("/api/v1/launcher/config");
  return { ok: true, data: { manifestVersion } };
}

export async function deleteModpackFileAction(
  fileId: string
): Promise<ActionResult<{ manifestVersion: string }>> {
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

  const manifestVersion = await touchServerManifest(existing.server_id);

  await admin.from("audit_logs").insert({
    user_id: guard.userId,
    actor: guard.username,
    action: "modpack.file_deleted",
    target_type: "server",
    target_id: existing.server_id,
    details: { filePath: existing.file_path, manifestVersion },
  });

  revalidatePath(`/api/v1/launcher/manifest/${existing.server_id}`);
  revalidatePath("/api/v1/launcher/config");
  return { ok: true, data: { manifestVersion } };
}

export async function bumpModpackVersionAction(
  serverId: string,
  newVersion?: string
): Promise<ActionResult<{ manifestVersion: string }>> {
  const guard = await requireStaffPermission("servers.manage");
  if (!guard.ok) return { ok: false, code: guard.code, message: guard.message };

  const manifestVersion = await touchServerManifest(serverId, newVersion);
  revalidatePath(`/api/v1/launcher/manifest/${serverId}`);
  revalidatePath("/api/v1/launcher/config");
  return { ok: true, data: { manifestVersion } };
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
