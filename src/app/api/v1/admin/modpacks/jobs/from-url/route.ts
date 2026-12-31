import { NextResponse } from "next/server";
import { requireStaffPermission } from "@/lib/auth/rbac";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

function sanitizeServerId(raw: string): string {
  return (raw || "").trim().toLowerCase().replace(/[^a-z0-9_-]/g, "");
}

function isValidHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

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

  try {
    const body = (await req.json()) as {
      serverId: string;
      url: string;
      targetVersion?: string;
      replaceExisting?: boolean;
    };

    const serverId = sanitizeServerId(body.serverId);
    const url = (body.url || "").trim();
    if (!serverId || !url || !isValidHttpUrl(url)) {
      return NextResponse.json(
        { error: "Provide a valid serverId and direct HTTP/HTTPS modpack ZIP download URL." },
        { status: 400 }
      );
    }

    const jobId = crypto.randomUUID();
    const urlPath = new URL(url).pathname;
    const fileName = decodeURIComponent(urlPath.split("/").pop() || "modpack.zip").slice(0, 120);

    const admin = createSupabaseAdminClient();
    const { error: jobErr } = await admin.from("modpack_jobs").insert({
      id: jobId,
      server_id: serverId,
      source_type: "external_url",
      source_url: url,
      file_name: fileName.endsWith(".zip") ? fileName : `${fileName}.zip`,
      target_version: body.targetVersion?.trim() || null,
      replace_existing: Boolean(body.replaceExisting),
      status: "queued",
      progress_percent: 2,
      stage_message: "Queued external URL download for background worker...",
      created_by: guard.userId,
    });

    if (jobErr) {
      return NextResponse.json({ error: jobErr.message }, { status: 500 });
    }

    await admin
      .from("servers")
      .update({ external_archive_url: url, updated_at: new Date().toISOString() })
      .eq("id", serverId);

    await notifyWorkerWebhook(jobId);

    return NextResponse.json({
      ok: true,
      jobId,
      status: "queued",
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to queue URL import.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
