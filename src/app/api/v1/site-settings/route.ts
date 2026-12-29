import { NextResponse } from "next/server";
import { isSupabaseConfigured } from "@/lib/env";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";
export const revalidate = 0;

/**
 * Public site settings endpoint (no-store) so visitors always receive
 * the latest Christmas Event toggle state without redeployment.
 */
export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { ok: true, data: { christmasEvent: false } },
      { status: 200, headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  }

  try {
    const admin = createSupabaseAdminClient();
    const { data, error } = await admin
      .from("site_settings")
      .select("value, updated_at")
      .eq("key", "christmas_event")
      .maybeSingle();

    if (error) {
      return NextResponse.json(
        { ok: false, data: { christmasEvent: false }, error: { message: error.message } },
        { status: 200, headers: { "Cache-Control": "no-store, max-age=0" } }
      );
    }

    const enabled = Boolean(
      data?.value && typeof data.value === "object" && (data.value as Record<string, unknown>).enabled
    );

    return NextResponse.json(
      { ok: true, data: { christmasEvent: enabled, updatedAt: data?.updated_at ?? null } },
      { status: 200, headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        data: { christmasEvent: false },
        error: { message: err instanceof Error ? err.message : "Failed to load site settings" },
      },
      { status: 200, headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  }
}
