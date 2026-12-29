"use server";

import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { requireStaffPermission } from "@/lib/auth/rbac";
import { createNotification, type ActionResult } from "./notifications";

export interface AdminDeliveryRow {
  id: string;
  purchaseId: string | null;
  idempotencyKey: string;
  userId: string;
  playerUuid: string;
  username: string;
  productId: string | null;
  itemName: string;
  targetServerId: string | null;
  deliveryType: string;
  commands: string[];
  status: "pending" | "processing" | "delivered" | "failed" | "refunded";
  attempts: number;
  maxAttempts: number;
  lastError: string | null;
  nextRetryAt: string;
  deliveredAt: string | null;
  createdAt: string;
}

export interface DeliveryLogRow {
  id: string;
  deliveryId: string;
  serverId: string | null;
  status: string;
  message: string;
  createdAt: string;
}

export async function adminListDeliveriesAction(params?: {
  status?: string;
  search?: string;
}): Promise<ActionResult<AdminDeliveryRow[]>> {
  const guard = await requireStaffPermission("store.manage");
  if (!guard.ok) return { ok: false, code: guard.code, message: guard.message };

  const admin = createSupabaseAdminClient();
  let query = admin
    .from("purchase_deliveries")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(100);

  if (params?.status && params.status !== "all") {
    query = query.eq("status", params.status);
  }
  if (params?.search?.trim()) {
    const s = params.search.trim();
    query = query.or(`username.ilike.%${s}%,item_name.ilike.%${s}%`);
  }

  const { data, error } = await query;
  if (error) return { ok: false, code: "DB_ERROR", message: error.message };

  return {
    ok: true,
    data: (data || []).map((d) => ({
      id: d.id,
      purchaseId: d.purchase_id || null,
      idempotencyKey: d.idempotency_key,
      userId: d.user_id,
      playerUuid: d.player_uuid,
      username: d.username,
      productId: d.product_id || null,
      itemName: d.item_name,
      targetServerId: d.target_server_id || null,
      deliveryType: d.delivery_type,
      commands: Array.isArray(d.commands) ? d.commands.map(String) : [],
      status: d.status,
      attempts: Number(d.attempts ?? 0),
      maxAttempts: Number(d.max_attempts ?? 5),
      lastError: d.last_error || null,
      nextRetryAt: d.next_retry_at,
      deliveredAt: d.delivered_at || null,
      createdAt: d.created_at,
    })),
  };
}

export async function adminGetDeliveryLogsAction(
  deliveryId: string
): Promise<ActionResult<DeliveryLogRow[]>> {
  const guard = await requireStaffPermission("store.manage");
  if (!guard.ok) return { ok: false, code: guard.code, message: guard.message };

  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from("delivery_logs")
    .select("*")
    .eq("delivery_id", deliveryId)
    .order("created_at", { ascending: false })
    .limit(50);

  if (error) return { ok: false, code: "DB_ERROR", message: error.message };
  return {
    ok: true,
    data: (data || []).map((l) => ({
      id: l.id,
      deliveryId: l.delivery_id,
      serverId: l.server_id || null,
      status: l.status,
      message: l.message,
      createdAt: l.created_at,
    })),
  };
}

/**
 * Safely re-queues a failed delivery for retry without duplicating already-delivered items.
 */
export async function adminRetryDeliveryAction(deliveryId: string): Promise<ActionResult> {
  const guard = await requireStaffPermission("store.manage");
  if (!guard.ok) return { ok: false, code: guard.code, message: guard.message };

  const admin = createSupabaseAdminClient();
  const { data: d } = await admin
    .from("purchase_deliveries")
    .select("id, status, username, item_name, attempts, max_attempts")
    .eq("id", deliveryId)
    .single();

  if (!d) return { ok: false, code: "NOT_FOUND", message: "Delivery not found." };
  if (d.status === "delivered") {
    return { ok: false, code: "ALREADY_DELIVERED", message: "Already delivered — cannot retry to avoid duplication." };
  }
  if (d.status === "refunded") {
    return { ok: false, code: "REFUNDED", message: "Refunded deliveries cannot be retried." };
  }

  const nowIso = new Date().toISOString();
  const { error } = await admin
    .from("purchase_deliveries")
    .update({
      status: "pending",
      attempts: 0,
      last_error: null,
      next_retry_at: nowIso,
      updated_at: nowIso,
    })
    .eq("id", deliveryId);

  if (error) return { ok: false, code: "DB_ERROR", message: error.message };

  await admin.from("delivery_logs").insert({
    delivery_id: deliveryId,
    status: "pending",
    message: `Manual retry requested by ${guard.username}`,
    payload: { previousAttempts: d.attempts },
  });

  await admin.from("audit_logs").insert({
    user_id: guard.userId,
    actor: guard.username,
    action: "delivery.retry",
    target_type: "delivery",
    target_id: deliveryId,
    details: { username: d.username, itemName: d.item_name },
  });

  return { ok: true };
}

/**
 * Checks rank_subscriptions for soon-to-expire (<= 3 days) and expired ranks,
 * notifies players, and expires overdue temporary/monthly ranks.
 */
export async function adminProcessExpiringRanksAction(): Promise<
  ActionResult<{ reminded: number; expired: number }>
> {
  const guard = await requireStaffPermission("ranks.manage");
  if (!guard.ok) return { ok: false, code: guard.code, message: guard.message };

  const admin = createSupabaseAdminClient();
  const now = new Date();
  const nowIso = now.toISOString();
  const in3Days = new Date(now.getTime() + 3 * 86_400_000).toISOString();

  let reminded = 0;
  let expired = 0;

  // 1. Expire overdue subscriptions
  const { data: overdue } = await admin
    .from("rank_subscriptions")
    .select("id, user_id, rank_id")
    .eq("status", "active")
    .not("expires_at", "is", null)
    .lte("expires_at", nowIso);

  for (const sub of overdue || []) {
    await admin.from("rank_subscriptions").update({ status: "expired", updated_at: nowIso }).eq("id", sub.id);
    await admin
      .from("player_ranks")
      .update({ is_active: false })
      .eq("user_id", sub.user_id)
      .eq("rank_id", sub.rank_id);

    await createNotification({
      userIds: [sub.user_id],
      category: "rank",
      priority: "high",
      titleKa: "რანკის ვადა ამოიწურა",
      titleEn: "Rank Expired",
      titleRu: "Срок действия ранга истёк",
      messageKa: `თქვენი ${sub.rank_id.toUpperCase()} რანკის ვადა ამოიწურა. განახლება შესაძლებელია მაღაზიაში.`,
      messageEn: `Your ${sub.rank_id.toUpperCase()} rank has expired. Renew anytime in the store.`,
      messageRu: `Срок действия вашего ранга ${sub.rank_id.toUpperCase()} истёк. Продлить можно в магазине.`,
      linkUrl: "/store",
      createdByName: "Rank System",
    });
    expired += 1;
  }

  // 2. Remind players whose rank expires within 3 days
  const { data: soon } = await admin
    .from("rank_subscriptions")
    .select("id, user_id, rank_id, expires_at")
    .eq("status", "active")
    .is("reminded_at", null)
    .not("expires_at", "is", null)
    .gt("expires_at", nowIso)
    .lte("expires_at", in3Days);

  for (const sub of soon || []) {
    await admin.from("rank_subscriptions").update({ reminded_at: nowIso }).eq("id", sub.id);
    await createNotification({
      userIds: [sub.user_id],
      category: "rank",
      priority: "normal",
      titleKa: "რანკის ვადა მალე იწურება",
      titleEn: "Rank Expiring Soon",
      titleRu: "Срок ранга скоро истекает",
      messageKa: `თქვენი ${sub.rank_id.toUpperCase()} რანკი იწურება ${new Date(sub.expires_at!).toLocaleDateString()}. განაახლეთ დროის დაკარგვის გარეშე.`,
      messageEn: `Your ${sub.rank_id.toUpperCase()} rank expires on ${new Date(sub.expires_at!).toLocaleDateString()}. Renew now without losing remaining days.`,
      messageRu: `Ваш ранг ${sub.rank_id.toUpperCase()} истекает ${new Date(sub.expires_at!).toLocaleDateString()}. Продление сохранит оставшиеся дни.`,
      linkUrl: "/store",
      createdByName: "Rank System",
    });
    reminded += 1;
  }

  return { ok: true, data: { reminded, expired } };
}
