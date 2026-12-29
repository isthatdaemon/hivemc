"use server";

import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { requireStaffPermission } from "@/lib/auth/rbac";
import { isSupabaseConfigured } from "@/lib/env";

export type NotificationCategory =
  | "purchase"
  | "delivery"
  | "coins"
  | "gift"
  | "rank"
  | "punishment"
  | "support"
  | "bug_report"
  | "security"
  | "announcement";

export type NotificationPriority = "low" | "normal" | "high" | "urgent";

export interface NotificationItem {
  recipientId: string;
  notificationId: string;
  category: NotificationCategory;
  priority: NotificationPriority;
  titleKa: string;
  titleEn: string;
  titleRu: string;
  messageKa: string;
  messageEn: string;
  messageRu: string;
  linkUrl: string | null;
  createdByName: string;
  isRead: boolean;
  readAt: string | null;
  createdAt: string;
}

export interface ActionResult<T = undefined> {
  ok: boolean;
  code?: string;
  message?: string;
  data?: T;
}

/**
 * Internal server-side helper used by store, delivery, admin, punishment, and bug report flows.
 * Inserts a persistent notification and fans out recipient rows (triggering Supabase Realtime).
 */
export async function createNotification(params: {
  userIds?: string[];
  targetType?: "user" | "all" | "rank" | "role";
  targetValue?: string | null;
  category: NotificationCategory;
  priority?: NotificationPriority;
  titleKa: string;
  titleEn?: string;
  titleRu?: string;
  messageKa: string;
  messageEn?: string;
  messageRu?: string;
  linkUrl?: string | null;
  createdBy?: string | null;
  createdByName?: string;
  scheduledFor?: string | null;
}): Promise<{ ok: boolean; notificationId?: string; recipientCount?: number }> {
  if (!isSupabaseConfigured()) return { ok: false };
  try {
    const admin = createSupabaseAdminClient();
    const targetType = params.targetType || "user";
    let recipientIds: string[] = [];

    if (params.userIds && params.userIds.length > 0) {
      recipientIds = Array.from(new Set(params.userIds));
    } else if (targetType === "all") {
      const { data } = await admin.from("profiles").select("id");
      recipientIds = (data || []).map((p) => p.id);
    } else if (targetType === "role" && params.targetValue) {
      const { data } = await admin.from("profiles").select("id").eq("role", params.targetValue);
      recipientIds = (data || []).map((p) => p.id);
    } else if (targetType === "rank" && params.targetValue) {
      const { data } = await admin
        .from("player_ranks")
        .select("user_id")
        .eq("rank_id", params.targetValue)
        .eq("is_active", true);
      recipientIds = Array.from(new Set((data || []).map((r) => r.user_id)));
    }

    const { data: notif, error } = await admin
      .from("notifications")
      .insert({
        category: params.category,
        priority: params.priority || "normal",
        title_ka: params.titleKa,
        title_en: params.titleEn || params.titleKa,
        title_ru: params.titleRu || params.titleKa,
        message_ka: params.messageKa,
        message_en: params.messageEn || params.messageKa,
        message_ru: params.messageRu || params.messageKa,
        link_url: params.linkUrl || null,
        target_type: targetType,
        target_value: params.targetValue || null,
        created_by: params.createdBy || null,
        created_by_name: params.createdByName || "System",
        scheduled_for: params.scheduledFor || null,
        sent_at: params.scheduledFor || new Date().toISOString(),
      })
      .select("id")
      .single();

    if (error || !notif) return { ok: false };

    if (recipientIds.length > 0) {
      const rows = recipientIds.map((uid) => ({
        notification_id: notif.id,
        user_id: uid,
      }));
      // Insert in chunks of 500 to stay safe with large player counts
      for (let i = 0; i < rows.length; i += 500) {
        await admin.from("notification_recipients").insert(rows.slice(i, i + 500));
      }
    }

    return { ok: true, notificationId: notif.id, recipientCount: recipientIds.length };
  } catch {
    return { ok: false };
  }
}

/**
 * Fetches authenticated player's notifications with optional filters & pagination.
 */
export async function getMyNotificationsAction(params?: {
  category?: string;
  readFilter?: "all" | "unread" | "read";
  page?: number;
  pageSize?: number;
}): Promise<ActionResult<{ items: NotificationItem[]; unreadCount: number; total: number }>> {
  if (!isSupabaseConfigured()) return { ok: false, code: "BACKEND_NOT_CONFIGURED" };

  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, code: "BACKEND_NOT_CONFIGURED" };

  const { data: userRes } = await supabase.auth.getUser();
  if (!userRes?.user) return { ok: false, code: "UNAUTHORIZED" };

  const page = Math.max(1, params?.page || 1);
  const pageSize = Math.min(50, Math.max(5, params?.pageSize || 15));
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  const admin = createSupabaseAdminClient();
  const { data: allRows, error } = await admin
    .from("notification_recipients")
    .select(
      "id, notification_id, is_read, read_at, created_at, notifications!inner(id, category, priority, title_ka, title_en, title_ru, message_ka, message_en, message_ru, link_url, created_by_name, scheduled_for)"
    )
    .eq("user_id", userRes.user.id)
        .order("created_at", { ascending: false })
    .limit(250);

  if (error) return { ok: false, code: "DB_ERROR", message: error.message };

  const now = Date.now();
  const visible: NotificationItem[] = [];
  let unreadCount = 0;

  for (const row of allRows || []) {
    const n = Array.isArray(row.notifications) ? row.notifications[0] : row.notifications;
    if (!n) continue;
    if (n.scheduled_for && new Date(n.scheduled_for).getTime() > now) continue;
    if (!row.is_read) unreadCount += 1;

    if (params?.category && params.category !== "all" && n.category !== params.category) continue;
    if (params?.readFilter === "unread" && row.is_read) continue;
    if (params?.readFilter === "read" && !row.is_read) continue;

    visible.push({
      recipientId: row.id,
      notificationId: n.id,
      category: n.category as NotificationCategory,
      priority: n.priority as NotificationPriority,
      titleKa: n.title_ka,
      titleEn: n.title_en || n.title_ka,
      titleRu: n.title_ru || n.title_ka,
      messageKa: n.message_ka,
      messageEn: n.message_en || n.message_ka,
      messageRu: n.message_ru || n.message_ka,
      linkUrl: n.link_url || null,
      createdByName: n.created_by_name || "System",
      isRead: Boolean(row.is_read),
      readAt: row.read_at || null,
      createdAt: row.created_at,
    });
  }

  return {
    ok: true,
    data: {
      items: visible.slice(from, to + 1),
      unreadCount,
      total: visible.length,
    },
  };
}

export async function markNotificationReadAction(recipientId: string): Promise<ActionResult> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, code: "BACKEND_NOT_CONFIGURED" };
  const { data: userRes } = await supabase.auth.getUser();
  if (!userRes?.user) return { ok: false, code: "UNAUTHORIZED" };

  const admin = createSupabaseAdminClient();
  const { error } = await admin
    .from("notification_recipients")
    .update({ is_read: true, read_at: new Date().toISOString() })
    .eq("id", recipientId)
    .eq("user_id", userRes.user.id);

  if (error) return { ok: false, code: "DB_ERROR", message: error.message };
  return { ok: true };
}

export async function markAllNotificationsReadAction(): Promise<ActionResult> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, code: "BACKEND_NOT_CONFIGURED" };
  const { data: userRes } = await supabase.auth.getUser();
  if (!userRes?.user) return { ok: false, code: "UNAUTHORIZED" };

  const admin = createSupabaseAdminClient();
  const { error } = await admin
    .from("notification_recipients")
    .update({ is_read: true, read_at: new Date().toISOString() })
    .eq("user_id", userRes.user.id)
    .eq("is_read", false)
    .is("deleted_at", null);

  if (error) return { ok: false, code: "DB_ERROR", message: error.message };
  return { ok: true };
}

export async function deleteNotificationAction(recipientId: string): Promise<ActionResult> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, code: "BACKEND_NOT_CONFIGURED" };
  const { data: userRes } = await supabase.auth.getUser();
  if (!userRes?.user) return { ok: false, code: "UNAUTHORIZED" };

  const admin = createSupabaseAdminClient();
  // Look up notification_id first so we only delete this player's recipient row
  // (shared announcements remain intact for other players)
  const { data: rec } = await admin
    .from("notification_recipients")
    .select("id, notification_id")
    .eq("id", recipientId)
    .eq("user_id", userRes.user.id)
    .single();

  if (!rec) return { ok: false, code: "NOT_FOUND", message: "Notification not found." };

  const { error } = await admin
    .from("notification_recipients")
    .delete()
    .eq("id", recipientId)
    .eq("user_id", userRes.user.id);

  if (error) return { ok: false, code: "DB_ERROR", message: error.message };

  // Clean up orphaned personal notification if zero recipients remain
  const { count } = await admin
    .from("notification_recipients")
    .select("id", { count: "exact", head: true })
    .eq("notification_id", rec.notification_id);
  if ((count ?? 0) === 0) {
    await admin.from("notifications").delete().eq("id", rec.notification_id).eq("target_type", "user");
  }

  return { ok: true };
}

export async function deleteAllNotificationsAction(): Promise<ActionResult<{ deleted: number }>> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, code: "BACKEND_NOT_CONFIGURED" };
  const { data: userRes } = await supabase.auth.getUser();
  if (!userRes?.user) return { ok: false, code: "UNAUTHORIZED" };

  const admin = createSupabaseAdminClient();
  const { data: rows, error: fetchErr } = await admin
    .from("notification_recipients")
    .select("id, notification_id")
    .eq("user_id", userRes.user.id);

  if (fetchErr) return { ok: false, code: "DB_ERROR", message: fetchErr.message };
  if (!rows || rows.length === 0) return { ok: true, data: { deleted: 0 } };

  const { error } = await admin
    .from("notification_recipients")
    .delete()
    .eq("user_id", userRes.user.id);

  if (error) return { ok: false, code: "DB_ERROR", message: error.message };
  return { ok: true, data: { deleted: rows.length } };
}

// ---------------------------------------------------------------------------
// Admin Notification Management
// ---------------------------------------------------------------------------
const AdminSendNotificationSchema = z.object({
  targetType: z.enum(["user", "all", "rank", "role"]),
  targetValue: z.string().max(120).optional().nullable(),
  category: z.enum([
    "purchase",
    "delivery",
    "coins",
    "gift",
    "rank",
    "punishment",
    "support",
    "bug_report",
    "security",
    "announcement",
  ]),
  priority: z.enum(["low", "normal", "high", "urgent"]).default("normal"),
  titleKa: z.string().min(2).max(160),
  titleEn: z.string().max(160).optional(),
  titleRu: z.string().max(160).optional(),
  messageKa: z.string().min(2).max(2000),
  messageEn: z.string().max(2000).optional(),
  messageRu: z.string().max(2000).optional(),
  linkUrl: z.string().max(300).optional().nullable(),
  scheduledFor: z.string().optional().nullable(),
});

export async function adminSendNotificationAction(
  input: unknown
): Promise<ActionResult<{ notificationId: string; recipientCount: number }>> {
  const guard = await requireStaffPermission("news.manage");
  if (!guard.ok) return { ok: false, code: guard.code, message: guard.message };

  const parsed = AdminSendNotificationSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, code: "VALIDATION_ERROR", message: "Invalid notification payload." };
  }

  const d = parsed.data;
  let userIds: string[] | undefined;

  if (d.targetType === "user") {
    const admin = createSupabaseAdminClient();
    const val = (d.targetValue || "").trim();
    if (!val) return { ok: false, code: "TARGET_REQUIRED", message: "Please specify a username or user ID." };
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(val);
    const { data: profile } = isUuid
      ? await admin.from("profiles").select("id").eq("id", val).single()
      : await admin.from("profiles").select("id").ilike("username", val).single();
    if (!profile) return { ok: false, code: "USER_NOT_FOUND", message: "Player not found." };
    userIds = [profile.id];
  }

  // Only allow safe internal website links starting with /
  const safeLink = d.linkUrl && d.linkUrl.trim().startsWith("/") ? d.linkUrl.trim() : null;

  const res = await createNotification({
    userIds,
    targetType: d.targetType,
    targetValue: d.targetValue || null,
    category: d.category,
    priority: d.priority,
    titleKa: d.titleKa,
    titleEn: d.titleEn,
    titleRu: d.titleRu,
    messageKa: d.messageKa,
    messageEn: d.messageEn,
    messageRu: d.messageRu,
    linkUrl: safeLink,
    createdBy: guard.userId,
    createdByName: guard.username,
    scheduledFor: d.scheduledFor || null,
  });

  if (!res.ok || !res.notificationId) {
    return { ok: false, code: "SEND_FAILED", message: "Failed to create notification." };
  }

  const admin = createSupabaseAdminClient();
  await admin.from("audit_logs").insert({
    user_id: guard.userId,
    actor: guard.username,
    action: "notification.sent",
    target_type: d.targetType,
    target_id: d.targetValue || "all",
    details: { notificationId: res.notificationId, recipientCount: res.recipientCount, category: d.category },
  });

  return {
    ok: true,
    data: { notificationId: res.notificationId, recipientCount: res.recipientCount || 0 },
  };
}

export interface AdminSentNotificationRow {
  id: string;
  category: string;
  priority: string;
  titleKa: string;
  titleEn: string;
  targetType: string;
  targetValue: string | null;
  createdByName: string;
  scheduledFor: string | null;
  createdAt: string;
  totalRecipients: number;
  readCount: number;
}

export async function adminListSentNotificationsAction(): Promise<
  ActionResult<AdminSentNotificationRow[]>
> {
  const guard = await requireStaffPermission("news.manage");
  if (!guard.ok) return { ok: false, code: guard.code, message: guard.message };

  const admin = createSupabaseAdminClient();
  const { data: notifs, error } = await admin
    .from("notifications")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(60);

  if (error) return { ok: false, code: "DB_ERROR", message: error.message };

  const ids = (notifs || []).map((n) => n.id);
  const stats = new Map<string, { total: number; read: number }>();

  if (ids.length > 0) {
    const { data: recs } = await admin
      .from("notification_recipients")
      .select("notification_id, is_read")
      .in("notification_id", ids);

    for (const r of recs || []) {
      const cur = stats.get(r.notification_id) || { total: 0, read: 0 };
      cur.total += 1;
      if (r.is_read) cur.read += 1;
      stats.set(r.notification_id, cur);
    }
  }

  return {
    ok: true,
    data: (notifs || []).map((n) => {
      const st = stats.get(n.id) || { total: 0, read: 0 };
      return {
        id: n.id,
        category: n.category,
        priority: n.priority,
        titleKa: n.title_ka,
        titleEn: n.title_en || n.title_ka,
        targetType: n.target_type,
        targetValue: n.target_value || null,
        createdByName: n.created_by_name || "System",
        scheduledFor: n.scheduled_for || null,
        createdAt: n.created_at,
        totalRecipients: st.total,
        readCount: st.read,
      };
    }),
  };
}
