import { timingSafeEqual } from "crypto";
import { apiError, apiSuccess } from "@/lib/api/response";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

function verifyServerKey(request: Request): boolean {
  const expected = process.env.MINECRAFT_SERVER_API_KEY?.trim() || process.env.SERVER_DELIVERY_KEY?.trim();
  if (!expected) return false;
  const provided = request.headers.get("x-server-key")?.trim() || "";
  if (!provided || provided.length !== expected.length) return false;
  try {
    return timingSafeEqual(Buffer.from(provided), Buffer.from(expected));
  } catch {
    return false;
  }
}

/**
 * GET /api/v1/delivery/pending?serverId=hive-tech&onlineUuids=uuid1,uuid2
 * Called by the Minecraft server bridge (Youer plugin / RCON daemon).
 * Protected by `x-server-key` header (constant-time compare).
 * Returns pending or retryable deliveries and atomically marks them `processing`.
 */
export async function GET(request: Request) {
  if (!verifyServerKey(request)) {
    return apiError("UNAUTHORIZED_SERVER", "Invalid or missing x-server-key header.", 401);
  }

  const { searchParams } = new URL(request.url);
  const serverId = searchParams.get("serverId")?.trim() || null;
  const onlineUuidsParam = searchParams.get("onlineUuids")?.trim() || "";
  const onlineUuids = onlineUuidsParam
    ? onlineUuidsParam
        .split(",")
        .map((u) => u.trim().toLowerCase())
        .filter(Boolean)
    : [];
  const limit = Math.min(50, Math.max(1, Number(searchParams.get("limit") || 25)));

  try {
    const admin = createSupabaseAdminClient();
    const nowIso = new Date().toISOString();

    let query = admin
      .from("purchase_deliveries")
      .select("*")
      .in("status", ["pending", "failed"])
      .lte("next_retry_at", nowIso)
      .order("created_at", { ascending: true })
      .limit(limit);

    if (serverId) {
      query = query.or(`target_server_id.is.null,target_server_id.eq.${serverId}`);
    }

    const { data: candidates, error } = await query;
    if (error) return apiError("DB_ERROR", error.message, 500);

    const eligible = (candidates || []).filter((d) => {
      if ((d.attempts ?? 0) >= (d.max_attempts ?? 5)) return false;
      // If onlineUuids provided, prioritize online players for command deliveries
      if (onlineUuids.length > 0 && d.delivery_type === "command") {
        return onlineUuids.includes(String(d.player_uuid).toLowerCase());
      }
      return true;
    });

    const claimed = [];
    for (const d of eligible) {
      const nextAttempt = Number(d.attempts ?? 0) + 1;
      const { data: updated, error: updErr } = await admin
        .from("purchase_deliveries")
        .update({
          status: "processing",
          attempts: nextAttempt,
          updated_at: nowIso,
        })
        .eq("id", d.id)
        .in("status", ["pending", "failed"])
        .select("*")
        .single();

      if (!updErr && updated) {
        await admin.from("delivery_logs").insert({
          delivery_id: updated.id,
          server_id: serverId,
          status: "processing",
          message: `Dispatched to ${serverId || "server"} (attempt ${nextAttempt}/${updated.max_attempts})`,
          payload: { onlineFiltered: onlineUuids.length > 0 },
        });

        claimed.push({
          id: updated.id,
          idempotencyKey: updated.idempotency_key,
          playerUuid: updated.player_uuid,
          username: updated.username,
          itemName: updated.item_name,
          productId: updated.product_id,
          targetServerId: updated.target_server_id,
          deliveryType: updated.delivery_type,
          commands: Array.isArray(updated.commands) ? updated.commands : [],
          attempts: updated.attempts,
          maxAttempts: updated.max_attempts,
        });
      }
    }

    return apiSuccess({ serverId, count: claimed.length, deliveries: claimed }, 200, {
      "Cache-Control": "no-store",
    });
  } catch (err) {
    return apiError(
      "INTERNAL_ERROR",
      err instanceof Error ? err.message : "Failed to fetch pending deliveries",
      500
    );
  }
}
