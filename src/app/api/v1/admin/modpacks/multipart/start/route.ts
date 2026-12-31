import { NextResponse } from "next/server";
import { requireStaffPermission } from "@/lib/auth/rbac";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import {
  buildPublicObjectUrl,
  createMultipartUpload,
  getS3StorageConfig,
  presignS3Url,
} from "@/lib/storage/s3Client";

export const dynamic = "force-dynamic";

// 16 MB parts support up to 160 GB in S3/R2/B2 (10,000 parts max)
const PART_SIZE_BYTES = 16 * 1024 * 1024;
const SINGLE_PUT_THRESHOLD_BYTES = 32 * 1024 * 1024;

function sanitizeServerId(raw: string): string {
  return (raw || "").trim().toLowerCase().replace(/[^a-z0-9_-]/g, "");
}

function sanitizeFileName(raw: string): string {
  return (raw || "modpack.zip").replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120);
}

export async function POST(req: Request) {
  const guard = await requireStaffPermission("servers.manage");
  if (!guard.ok) {
    return NextResponse.json({ error: guard.message }, { status: 403 });
  }

  const s3Config = getS3StorageConfig();
  if (!s3Config) {
    return NextResponse.json(
      {
        error:
          "External S3 storage (Cloudflare R2 / Backblaze B2) is not configured yet. Add MODPACK_S3_ENDPOINT, MODPACK_S3_BUCKET, MODPACK_S3_ACCESS_KEY_ID, MODPACK_S3_SECRET_ACCESS_KEY, and MODPACK_PUBLIC_BASE_URL in Vercel environment variables.",
      },
      { status: 503 }
    );
  }

  try {
    const body = (await req.json()) as {
      serverId: string;
      fileName: string;
      fileSize: number;
      targetVersion?: string;
      replaceExisting?: boolean;
    };

    const serverId = sanitizeServerId(body.serverId);
    const fileName = sanitizeFileName(body.fileName);
    const fileSize = Number(body.fileSize || 0);

    if (!serverId || !fileName.toLowerCase().endsWith(".zip") || fileSize <= 0) {
      return NextResponse.json(
        { error: "Provide a valid serverId, .zip fileName, and positive fileSize." },
        { status: 400 }
      );
    }

    const jobId = crypto.randomUUID();
    const sourceKey = `incoming/${serverId}/${jobId}/${fileName}`;
    const admin = createSupabaseAdminClient();

    if (fileSize <= SINGLE_PUT_THRESHOLD_BYTES) {
      const uploadUrl = presignS3Url({
        config: s3Config,
        method: "PUT",
        key: sourceKey,
        expiresInSeconds: 3600,
      });

      const { error: jobErr } = await admin.from("modpack_jobs").insert({
        id: jobId,
        server_id: serverId,
        source_type: "upload",
        source_key: sourceKey,
        source_url: buildPublicObjectUrl(s3Config, sourceKey),
        file_name: fileName,
        target_version: body.targetVersion?.trim() || null,
        replace_existing: Boolean(body.replaceExisting),
        status: "uploading",
        progress_percent: 0,
        stage_message: "Uploading ZIP directly to object storage...",
        bytes_total: fileSize,
        bytes_done: 0,
        created_by: guard.userId,
      });

      if (jobErr) {
        return NextResponse.json({ error: jobErr.message }, { status: 500 });
      }

      return NextResponse.json({
        mode: "single",
        jobId,
        provider: s3Config.provider,
        key: sourceKey,
        uploadUrl,
        partSize: fileSize,
      });
    }

    const { uploadId } = await createMultipartUpload(s3Config, sourceKey, "application/zip");
    const totalParts = Math.ceil(fileSize / PART_SIZE_BYTES);

    const { error: jobErr } = await admin.from("modpack_jobs").insert({
      id: jobId,
      server_id: serverId,
      source_type: "upload",
      source_key: sourceKey,
      source_url: buildPublicObjectUrl(s3Config, sourceKey),
      file_name: fileName,
      target_version: body.targetVersion?.trim() || null,
      replace_existing: Boolean(body.replaceExisting),
      upload_id: uploadId,
      status: "uploading",
      progress_percent: 0,
      stage_message: `Uploading ZIP directly to ${s3Config.provider.toUpperCase()} (${totalParts} parts)...`,
      bytes_total: fileSize,
      bytes_done: 0,
      created_by: guard.userId,
    });

    if (jobErr) {
      return NextResponse.json({ error: jobErr.message }, { status: 500 });
    }

    return NextResponse.json({
      mode: "multipart",
      jobId,
      provider: s3Config.provider,
      key: sourceKey,
      uploadId,
      partSize: PART_SIZE_BYTES,
      totalParts,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to initialize upload.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
