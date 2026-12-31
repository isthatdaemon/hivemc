import { NextResponse } from "next/server";
import { requireStaffPermission } from "@/lib/auth/rbac";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { isExternalStorageConfigured, getS3StorageConfig } from "@/lib/storage/s3Client";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const guard = await requireStaffPermission("servers.manage");
  if (!guard.ok) {
    return NextResponse.json({ error: guard.message }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const serverId = (searchParams.get("serverId") || "").trim().toLowerCase().replace(/[^a-z0-9_-]/g, "");

  const admin = createSupabaseAdminClient();
  let query = admin
    .from("modpack_jobs")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(20);

  if (serverId) {
    query = query.eq("server_id", serverId);
  }

  const { data, error } = await query;
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const s3Cfg = getS3StorageConfig();

  return NextResponse.json({
    storage: {
      configured: isExternalStorageConfigured(),
      provider: s3Cfg?.provider || null,
      bucket: s3Cfg?.bucket || null,
      publicBaseUrl: s3Cfg?.publicBaseUrl || null,
    },
    jobs: data || [],
  });
}
