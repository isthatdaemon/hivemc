import { NextResponse } from "next/server";
import { requireStaffPermission } from "@/lib/auth/rbac";
import { getS3StorageConfig, presignS3Url } from "@/lib/storage/s3Client";

export const dynamic = "force-dynamic";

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
      key: string;
      uploadId: string;
      partNumbers: number[];
    };

    if (!body.key || !body.uploadId || !Array.isArray(body.partNumbers) || body.partNumbers.length === 0) {
      return NextResponse.json({ error: "key, uploadId, and partNumbers are required." }, { status: 400 });
    }

    if (body.partNumbers.length > 50) {
      return NextResponse.json({ error: "Maximum 50 part URLs per request." }, { status: 400 });
    }

    const urls = body.partNumbers.map((partNumber) => ({
      partNumber,
      url: presignS3Url({
        config: s3Config,
        method: "PUT",
        key: body.key,
        expiresInSeconds: 3600,
        query: {
          partNumber: String(partNumber),
          uploadId: body.uploadId,
        },
      }),
    }));

    return NextResponse.json({ urls });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to sign part URLs.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
