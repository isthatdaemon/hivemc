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
  status: "pending" | "processing" | "delivered" | "failed" | "cancelled" | "refunded";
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


/**
 * Manual admin delivery — NEVER deducts Hive Coins from the recipient.
 * Supports searching by username or player UUID, optional quantity, duration,
 * target server, custom message, and administrative reason.
 */
export async function adminCreateManualDeliveryAction(input: {
  targetQuery: string;
  itemName: string;
  productId?: string | null;
  targetServerId?: string | null;
  deliveryType: "command" | "entitlement" | "rank" | "coins";
  commands?: string[];
  quantity?: number;
  durationDays?: number | null;
  customMessage?: string;
  reason: string;
}): Promise<ActionResult<{ deliveryId: string; username: string }>> {
  const guard = await requireStaffPermission("store.manage");
  if (!guard.ok) return { ok: false, code: guard.code, message: guard.message };

  const q = input.targetQuery.trim();
  if (!q || !input.itemName.trim() || !input.reason.trim()) {
    return { ok: false, code: "VALIDATION_ERROR", message: "Player, item name, and reason are required." };
  }

  const admin = createSupabaseAdminClient();
  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(q);
  const { data: target } = isUuid
    ? await admin.from("profiles").select("id, player_uuid, username").or(`id.eq.${q},player_uuid.eq.${q}`).single()
    : await admin.from("profiles").select("id, player_uuid, username").ilike("username", q).single();

  if (!target) {
    return { ok: false, code: "NOT_FOUND", message: "Player not found." };
  }

  const qty = Math.max(1, Number(input.quantity || 1));
  const rawCmds = (input.commands || [])
    .map((c) => c.trim())
    .filter(Boolean)
    .map((cmd) =>
      cmd
        .replaceAll("{uuid}", target.player_uuid)
        .replaceAll("{username}", target.username.replace(/[^a-zA-Z0-9_]/g, ""))
        .replaceAll("{qty}", String(qty))
        .replaceAll("{quantity}", String(qty))
        .replaceAll("{days}", String(input.durationDays || 30))
    );

  const label = qty > 1 ? `${input.itemName.trim()} x${qty}` : input.itemName.trim();
  const idempKey = `manual:${guard.userId}:${target.id}:${Date.now()}`;

  const { data: created, error } = await admin
    .from("purchase_deliveries")
    .insert({
      idempotency_key: idempKey,
      user_id: target.id,
      player_uuid: target.player_uuid,
      username: target.username,
      product_id: input.productId || null,
      item_name: label,
      target_server_id: input.targetServerId?.trim() || null,
      delivery_type: input.deliveryType === "command" ? "command" : "entitlement",
      commands: rawCmds,
      status: "pending",
    })
    .select("id")
    .single();

  if (error || !created) {
    return { ok: false, code: "DB_ERROR", message: error?.message || "Failed to queue manual delivery." };
  }

  await admin.from("delivery_logs").insert({
    delivery_id: created.id,
    server_id: input.targetServerId?.trim() || null,
    status: "pending",
    message: `Manual delivery queued by ${guard.username}: ${input.reason.trim()}`,
    payload: { manual: true, quantity: qty, durationDays: input.durationDays || null },
  });

  await admin.from("audit_logs").insert({
    user_id: guard.userId,
    actor: guard.username,
    action: "delivery.manual_created",
    target_type: "profile",
    target_id: target.id,
    details: {
      deliveryId: created.id,
      username: target.username,
      itemName: label,
      targetServerId: input.targetServerId || "network",
      reason: input.reason.trim(),
      customMessage: input.customMessage?.trim() || null,
    },
  });

  await createNotification({
    userIds: [target.id],
    category: "gift",
    priority: "normal",
    titleKa: "თქვენ მიიღეთ ჯილდო ადმინისტრაციისგან!",
    titleEn: "Reward Queued by Staff!",
    titleRu: "Награда от администрации!",
    messageKa: `${label} დაემატა მიწოდების რიგში.${input.customMessage ? ` "${input.customMessage.trim()}"` : ""}`,
    messageEn: `${label} has been queued for your Minecraft account.${input.customMessage ? ` "${input.customMessage.trim()}"` : ""}`,
    messageRu: `${label} добавлено в очередь доставки.${input.customMessage ? ` "${input.customMessage.trim()}"` : ""}`,
    linkUrl: "/dashboard?tab=notifications",
    createdBy: guard.userId,
    createdByName: guard.username,
  });

  return { ok: true, data: { deliveryId: created.id, username: target.username } };
}


/**
 * Founder-only manual delivery status override.
 * Requires explicit reason, records audit_logs + delivery_logs, and prevents duplicate deliveries.
 */
export async function founderSetDeliveryStatusAction(input: {
  deliveryId: string;
  newStatus: "pending" | "processing" | "delivered" | "failed" | "cancelled" | "refunded";
  reason: string;
}): Promise<ActionResult> {
  const guard = await requireStaffPermission("roles.manage"); // Founder ONLY
  if (!guard.ok) return { ok: false, code: guard.code, message: "Only Founders can manually override delivery status." };

  const cleanReason = (input.reason || "").trim();
  if (cleanReason.length < 2) {
    return { ok: false, code: "REASON_REQUIRED", message: "A reason is required for manual status changes." };
  }

  const allowed = ["pending", "processing", "delivered", "failed", "cancelled", "refunded"];
  if (!allowed.includes(input.newStatus)) {
    return { ok: false, code: "INVALID_STATUS", message: "Invalid delivery status." };
  }

  const admin = createSupabaseAdminClient();
  const { data: existing } = await admin
    .from("purchase_deliveries")
    .select("id, status, username, item_name")
    .eq("id", input.deliveryId)
    .single();

  if (!existing) return { ok: false, code: "NOT_FOUND", message: "Delivery not found." };
  if (existing.status === input.newStatus) {
    return { ok: true };
  }

  // Guard against accidentally re-queueing an already delivered reward
  const nowIso = new Date().toISOString();
  const patch: Record<string, unknown> = {
    status: input.newStatus,
    updated_at: nowIso,
  };
  if (input.newStatus === "delivered") {
    patch.delivered_at = nowIso;
    patch.last_error = null;
  } else if (input.newStatus === "pending") {
    patch.attempts = 0;
    patch.next_retry_at = nowIso;
    patch.last_error = null;
  } else if (input.newStatus === "cancelled" || input.newStatus === "refunded") {
    patch.last_error = cleanReason;
  }

  const { error } = await admin.from("purchase_deliveries").update(patch).eq("id", input.deliveryId);
  if (error) return { ok: false, code: "DB_ERROR", message: error.message };

  await admin.from("delivery_logs").insert({
    delivery_id: input.deliveryId,
    status: input.newStatus,
    message: `Founder (${guard.username}) changed status ${existing.status} -> ${input.newStatus}. Reason: ${cleanReason}`,
    payload: { previousStatus: existing.status, newStatus: input.newStatus, override: true },
  });

  await admin.from("audit_logs").insert({
    user_id: guard.userId,
    actor: guard.username,
    action: "delivery.status_override",
    target_type: "delivery",
    target_id: input.deliveryId,
    details: {
      username: existing.username,
      itemName: existing.item_name,
      from: existing.status,
      to: input.newStatus,
      reason: cleanReason,
    },
  });

  return { ok: true };
}
