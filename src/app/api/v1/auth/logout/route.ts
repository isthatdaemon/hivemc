import { apiSuccess } from "@/lib/api/response";
import { requireLauncherAuth } from "@/lib/launcher/auth-guard";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export async function POST(request: Request) {
  const auth = await requireLauncherAuth(request);
  if (!auth.ok) return auth.response;

  const admin = createSupabaseAdminClient();
  const now = new Date().toISOString();

  await admin
    .from("launcher_sessions")
    .update({ revoked_at: now })
    .eq("id", auth.claims.sid)
    .eq("user_id", auth.claims.sub);

  await admin
    .from("game_sessions")
    .update({ revoked_at: now })
    .eq("launcher_session_id", auth.claims.sid);

  return apiSuccess({ revoked: true, sessionId: auth.claims.sid });
}
