import { NextResponse } from "next/server";
import { requireStaffPermission } from "@/lib/auth/rbac";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { completeMultipartUpload, getS3StorageConfig } from "@/lib/storage/s3Client";

export const dynamic = "force-dynamic";

async function notifyWorkerWebhook(jobId: string): Promise<void> {
  const webhookUrl = (process.env.MODPACK_WORKER_WEBHOOK_URL || "").trim();
  if (!webhookUrl) return;
  try {
    await fetch(webhookUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(process.env.MODPACK_WORKER_SECRET
          ? { Authorization: `Bearer ${process.env.MODPACK_WORKER_SECRET}` }
          : {}),
      },
      body: JSON.stringify({ jobId }),
      signal: AbortSignal.timeout(5000),
    });
  } catch {
    // Non-fatal: background worker polls public.modpack_jobs automatically
  }
}

export async function POST(req: Request) {
  const guard = await requireStaffPermission("servers.manage");
  if (!guard.ok) {
    return NextResponse.json({ error: guard.message }, { status: 403 });
  }

  const s3Config = getS3StorageConfig();
  if (!s3Config) {
    return NextResponse.json({ error: "External S3 storage is not configured." }, { status: 503 });
  }

  try {
    const body = (await req.json()) as {
      jobId: string;
      key: string;
      uploadId?: string;
      mode?: "single" | "multipart";
      parts?: Array<{ partNumber: number; etag: string }>;
    };

    if (!body.jobId || !body.key) {
      return NextResponse.json({ error: "jobId and key are required." }, { status: 400 });
    }

    if (body.mode !== "single") {
      if (!body.uploadId || !Array.isArray(body.parts) || body.parts.length === 0) {
        return NextResponse.json({ error: "uploadId and parts are required for multipart completion." }, { status: 400 });
      }
      await completeMultipartUpload(s3Config, body.key, body.uploadId, body.parts);
    }

    const admin = createSupabaseAdminClient();
    const { error } = await admin
      .from("modpack_jobs")
      .update({
        status: "queued",
        progress_percent: 5,
        stage_message: "Upload complete. Queued for background extraction & SHA-256 manifest generation...",
        updated_at: new Date().toISOString(),
      })
      .eq("id", body.jobId);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    await notifyWorkerWebhook(body.jobId);

    return NextResponse.json({
      ok: true,
      jobId: body.jobId,
      status: "queued",
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to complete upload.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
