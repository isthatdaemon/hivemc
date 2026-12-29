import { apiSuccess } from "@/lib/api/response";
import { requireLauncherAuth } from "@/lib/launcher/auth-guard";

export async function GET(request: Request) {
  const auth = await requireLauncherAuth(request);
  if (!auth.ok) return auth.response;

  return apiSuccess({
    id: auth.profile.id,
    playerUuid: auth.profile.player_uuid,
    username: auth.profile.username,
    email: auth.profile.email,
    accountStatus: auth.profile.account_status,
    role: auth.profile.role,
    lastLoginAt: auth.profile.last_login_at,
    createdAt: auth.profile.created_at,
  });
}
