import { NextResponse } from "next/server";
import { requireStaffPermission } from "@/lib/auth/rbac";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { abortMultipartUpload, getS3StorageConfig } from "@/lib/storage/s3Client";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const guard = await requireStaffPermission("servers.manage");
  if (!guard.ok) {
    return NextResponse.json({ error: guard.message }, { status: 403 });
  }

  const s3Config = getS3StorageConfig();
  try {
    const body = (await req.json()) as {
      jobId?: string;
      key?: string;
      uploadId?: string;
    };

    if (s3Config && body.key && body.uploadId) {
      await abortMultipartUpload(s3Config, body.key, body.uploadId);
    }

    if (body.jobId) {
      const admin = createSupabaseAdminClient();
      await admin
        .from("modpack_jobs")
        .update({
          status: "cancelled",
          stage_message: "Upload cancelled by administrator.",
          updated_at: new Date().toISOString(),
        })
        .eq("id", body.jobId);
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to abort upload.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
