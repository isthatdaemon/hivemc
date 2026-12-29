import { NextResponse } from "next/server";
import { verifyLauncherAccessToken } from "@/lib/launcher/tokens";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as { accessToken?: string };
    if (body.accessToken) {
      const claims = await verifyLauncherAccessToken(body.accessToken);
      if (claims?.sid) {
        const admin = createSupabaseAdminClient();
        await admin
          .from("launcher_sessions")
          .update({ revoked_at: new Date().toISOString() })
          .eq("id", claims.sid);
      }
    }
  } catch {
    // Always return 204 per Yggdrasil spec
  }
  return new NextResponse(null, { status: 204 });
}
