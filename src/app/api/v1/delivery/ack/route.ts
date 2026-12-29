import { timingSafeEqual } from "crypto";
import { z } from "zod";
import { apiError, apiSuccess } from "@/lib/api/response";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createNotification } from "@/actions/notifications";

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

const AckSchema = z.object({
  deliveryId: z.string().uuid(),
  serverId: z.string().max(64).optional(),
  success: z.boolean(),
  message: z.string().max(1000).optional(),
  error: z.string().max(1000).optional(),
});

/**
 * POST /api/v1/delivery/ack
 * Acknowledges fulfillment of a purchase delivery from the Minecraft server.
 * Handles retries with exponential backoff and sends automatic player notifications.
 */
export async function POST(request: Request) {
  if (!verifyServerKey(request)) {
    return apiError("UNAUTHORIZED_SERVER", "Invalid or missing x-server-key header.", 401);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Malformed JSON body.", 400);
  }

  const parsed = AckSchema.safeParse(body);
  if (!parsed.success) {
    return apiError("VALIDATION_ERROR", "Invalid delivery acknowledgment payload.", 400, parsed.error.flatten());
  }

  const { deliveryId, serverId, success, message, error: errText } = parsed.data;
  const admin = createSupabaseAdminClient();

  const { data: delivery, error: fetchErr } = await admin
    .from("purchase_deliveries")
    .select("*")
    .eq("id", deliveryId)
    .single();

  if (fetchErr || !delivery) {
    return apiError("NOT_FOUND", "Delivery record not found.", 404);
  }

  // Idempotency: already delivered or refunded
  if (delivery.status === "delivered" || delivery.status === "refunded") {
    return apiSuccess({ deliveryId, status: delivery.status, idempotent: true });
  }

  const now = new Date();
  const nowIso = now.toISOString();

  if (success) {
    await admin
      .from("purchase_deliveries")
      .update({
        status: "delivered",
        delivered_at: nowIso,
        last_error: null,
        updated_at: nowIso,
      })
      .eq("id", deliveryId);

    await admin.from("delivery_logs").insert({
      delivery_id: deliveryId,
      server_id: serverId || delivery.target_server_id || null,
      status: "delivered",
      message: message || "Successfully delivered in-game.",
      payload: { ackedAt: nowIso },
    });

    await createNotification({
      userIds: [delivery.user_id],
      category: "delivery",
      priority: "normal",
      titleKa: "შენაძენი მიწოდებულია",
      titleEn: "Purchase Delivered",
      titleRu: "Покупка доставлена",
      messageKa: `${delivery.item_name} წარმატებით ჩაირიცხა თქვენს Minecraft ანგარიშზე.`,
      messageEn: `${delivery.item_name} has been delivered to your Minecraft account.`,
      messageRu: `${delivery.item_name} успешно доставлено на ваш Minecraft-аккаунт.`,
      linkUrl: "/dashboard?tab=notifications",
      createdByName: "Delivery System",
    });

    return apiSuccess({ deliveryId, status: "delivered" });
  }

  // Failure path with exponential backoff (1m, 2m, 5m, 15m, 30m)
  const attempts = Number(delivery.attempts ?? 1);
  const maxAttempts = Number(delivery.max_attempts ?? 5);
  const backoffMinutes = [1, 2, 5, 15, 30][Math.min(attempts - 1, 4)] || 15;
  const nextRetryAt = new Date(now.getTime() + backoffMinutes * 60_000).toISOString();
  const failureMsg = errText || message || "Server execution failed.";

  await admin
    .from("purchase_deliveries")
    .update({
      status: "failed",
      last_error: failureMsg,
      next_retry_at: nextRetryAt,
      updated_at: nowIso,
    })
    .eq("id", deliveryId);

  await admin.from("delivery_logs").insert({
    delivery_id: deliveryId,
    server_id: serverId || delivery.target_server_id || null,
    status: "failed",
    message: failureMsg,
    payload: { attempts, maxAttempts, nextRetryAt },
  });

  if (attempts >= maxAttempts) {
    await createNotification({
      userIds: [delivery.user_id],
      category: "delivery",
      priority: "high",
      titleKa: "მიწოდება ვერ მოხერხდა",
      titleEn: "Delivery Failed",
      titleRu: "Ошибка доставки",
      messageKa: `${delivery.item_name}-ის მიწოდება ვერ მოხერხდა. გთხოვთ მიმართოთ მხარდაჭერას.`,
      messageEn: `Delivery of ${delivery.item_name} failed after multiple attempts. Staff will assist you.`,
      messageRu: `Не удалось доставить ${delivery.item_name}. Администрация проверит заказ.`,
      linkUrl: "/dashboard?tab=notifications",
      createdByName: "Delivery System",
    });
  }

  return apiSuccess({
    deliveryId,
    status: "failed",
    attempts,
    maxAttempts,
    nextRetryAt: attempts < maxAttempts ? nextRetryAt : null,
  });
}
