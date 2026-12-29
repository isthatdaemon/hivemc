"use server";

import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { requireStaffPermission } from "@/lib/auth/rbac";
import { normalizeRole, type StaffRole } from "@/lib/auth/roles";
import { createNotification, type ActionResult } from "./notifications";

export interface AdminPlayerDossier {
  profile: {
    id: string;
    playerUuid: string;
    username: string;
    email: string;
    role: StaffRole;
    accountStatus: string;
    skinUrl: string | null;
    capeUrl: string | null;
    createdAt: string;
    lastLoginAt: string | null;
    hiveCoins: number;
    rankId: string;
    rankName: string;
    rankColor: string;
    rankExpiresAt: string | null;
  };
  purchases: Array<{ id: string; itemName: string; priceHC: number; status: string; createdAt: string }>;
  transactions: Array<{ id: string; amount: number; type: string; description: string; createdAt: string }>;
  gifts: Array<{ id: string; itemName: string; itemType: string; senderName: string; createdAt: string }>;
  punishments: Array<{ id: string; type: string; reason: string; issuedBy: string; serverScope: string; isActive: boolean; expiresAt: string | null; createdAt: string }>;
  deliveries: Array<{ id: string; itemName: string; status: string; lastError: string | null; createdAt: string }>;
  tickets: Array<{ id: string; subject: string; status: string; createdAt: string }>;
  bugReports: Array<{ id: string; title: string; status: string; category: string; createdAt: string }>;
  auditLogs: Array<{ id: string; action: string; actor: string; createdAt: string }>;
}

export async function getAdminPlayerDossierAction(
  userId: string
): Promise<ActionResult<AdminPlayerDossier>> {
  const guard = await requireStaffPermission("players.view");
  if (!guard.ok) return { ok: false, code: guard.code, message: guard.message };

  const admin = createSupabaseAdminClient();
  const { data: profile, error } = await admin
    .from("profiles")
    .select("*")
    .eq("id", userId)
    .single();

  if (error || !profile) return { ok: false, code: "NOT_FOUND", message: "Player not found." };

  const [
    walletRes,
    ranksRes,
    purchasesRes,
    txRes,
    giftsRes,
    punishRes,
    delivRes,
    ticketsRes,
    bugsRes,
    auditRes,
  ] = await Promise.all([
    admin.from("wallets").select("balance_hc").eq("user_id", userId).single(),
    admin
      .from("player_ranks")
      .select("rank_id, is_active, expires_at, ranks(name, color, priority)")
      .eq("user_id", userId)
      .eq("is_active", true),
    admin.from("purchases").select("*").eq("user_id", userId).order("created_at", { ascending: false }).limit(25),
    admin.from("wallet_transactions").select("*").eq("user_id", userId).order("created_at", { ascending: false }).limit(25),
    admin.from("gifts").select("*").eq("recipient_id", userId).order("created_at", { ascending: false }).limit(20),
    admin.from("punishments").select("*").eq("user_id", userId).order("created_at", { ascending: false }).limit(25),
    admin.from("purchase_deliveries").select("*").eq("user_id", userId).order("created_at", { ascending: false }).limit(25),
    admin.from("support_tickets").select("*").eq("user_id", userId).order("created_at", { ascending: false }).limit(20),
    admin.from("bug_reports").select("*").eq("user_id", userId).order("created_at", { ascending: false }).limit(20),
    admin.from("audit_logs").select("*").eq("target_id", userId).order("created_at", { ascending: false }).limit(25),
  ]);

  let topRank = { id: "default", name: "PLAYER", color: "#A1A1AA", expiresAt: null as string | null, priority: -1 };
  for (const r of ranksRes.data || []) {
    if (r.expires_at && new Date(r.expires_at).getTime() <= Date.now()) continue;
    const obj = Array.isArray(r.ranks) ? r.ranks[0] : r.ranks;
    const prio = Number(obj?.priority ?? 0);
    if (prio > topRank.priority) {
      topRank = {
        id: r.rank_id,
        name: obj?.name || r.rank_id.toUpperCase(),
        color: obj?.color || "#A1A1AA",
        expiresAt: r.expires_at || null,
        priority: prio,
      };
    }
  }

  return {
    ok: true,
    data: {
      profile: {
        id: profile.id,
        playerUuid: profile.player_uuid,
        username: profile.username,
        email: profile.email,
        role: normalizeRole(profile.role),
        accountStatus: profile.account_status || "active",
        skinUrl: profile.active_skin_url || null,
        capeUrl: profile.active_cape_url || null,
        createdAt: profile.created_at,
        lastLoginAt: profile.last_login_at || null,
        hiveCoins: Number(walletRes.data?.balance_hc ?? 0),
        rankId: topRank.id,
        rankName: topRank.name,
        rankColor: topRank.color,
        rankExpiresAt: topRank.expiresAt,
      },
      purchases: (purchasesRes.data || []).map((p) => ({
        id: p.id,
        itemName: p.item_name || p.product_id || "Item",
        priceHC: Number(p.amount_hc ?? p.price_hc ?? 0),
        status: p.status || "completed",
        createdAt: p.created_at,
      })),
      transactions: (txRes.data || []).map((t) => ({
        id: t.id,
        amount: Number(t.amount_hc ?? t.amount ?? 0),
        type: t.type || "adjustment",
        description: t.description || t.reason || "",
        createdAt: t.created_at,
      })),
      gifts: (giftsRes.data || []).map((g) => ({
        id: g.id,
        itemName: g.item_name,
        itemType: g.item_type,
        senderName: g.sender_name || "Hive Team",
        createdAt: g.created_at,
      })),
      punishments: (punishRes.data || []).map((p) => ({
        id: p.id,
        type: p.type,
        reason: p.reason || "",
        issuedBy: p.issued_by_name || p.issued_by || "Staff",
        serverScope: p.server_scope || "global",
        isActive: Boolean(p.is_active),
        expiresAt: p.expires_at || null,
        createdAt: p.created_at,
      })),
      deliveries: (delivRes.data || []).map((d) => ({
        id: d.id,
        itemName: d.item_name,
        status: d.status,
        lastError: d.last_error || null,
        createdAt: d.created_at,
      })),
      tickets: (ticketsRes.data || []).map((t) => ({
        id: t.id,
        subject: t.subject || "Ticket",
        status: t.status || "open",
        createdAt: t.created_at,
      })),
      bugReports: (bugsRes.data || []).map((b) => ({
        id: b.id,
        title: b.title,
        status: b.status,
        category: b.category,
        createdAt: b.created_at,
      })),
      auditLogs: (auditRes.data || []).map((a) => ({
        id: a.id,
        action: a.action,
        actor: a.actor || "System",
        createdAt: a.created_at,
      })),
    },
  };
}

export async function adminResetPlayerCosmeticAction(input: {
  targetUserId: string;
  kind: "skin" | "cape";
}): Promise<ActionResult> {
  const guard = await requireStaffPermission("punishments.manage");
  if (!guard.ok) return { ok: false, code: guard.code, message: guard.message };

  const admin = createSupabaseAdminClient();
  const patch =
    input.kind === "skin"
      ? { active_skin_url: null }
      : { active_cape_url: null };

  const { error } = await admin.from("profiles").update(patch).eq("id", input.targetUserId);
  if (error) return { ok: false, code: "DB_ERROR", message: error.message };

  await admin.from("audit_logs").insert({
    user_id: guard.userId,
    actor: guard.username,
    action: `player.reset_${input.kind}`,
    target_type: "player",
    target_id: input.targetUserId,
    details: { kind: input.kind },
  });

  await createNotification({
    userIds: [input.targetUserId],
    category: "security",
    priority: "normal",
    titleKa: input.kind === "skin" ? "სკინი განულდა" : "კეიპი განულდა",
    titleEn: input.kind === "skin" ? "Skin Reset" : "Cape Reset",
    titleRu: input.kind === "skin" ? "Скин сброшен" : "Плащ сброшен",
    messageKa: `ადმინისტრაციამ (${guard.username}) განულა თქვენი ${input.kind === "skin" ? "სკინი" : "კეიპი"}.`,
    messageEn: `Staff (${guard.username}) reset your ${input.kind}.`,
    messageRu: `Администрация (${guard.username}) сбросила ваш ${input.kind === "skin" ? "скин" : "плащ"}.`,
    createdBy: guard.userId,
    createdByName: guard.username,
  });

  return { ok: true };
}

export async function adminToggleSuspendPlayerAction(input: {
  targetUserId: string;
  suspend: boolean;
  reason?: string;
}): Promise<ActionResult> {
  const guard = await requireStaffPermission("punishments.manage");
  if (!guard.ok) return { ok: false, code: guard.code, message: guard.message };

  const admin = createSupabaseAdminClient();
  const newStatus = input.suspend ? "suspended" : "active";
  const { error } = await admin
    .from("profiles")
    .update({ account_status: newStatus })
    .eq("id", input.targetUserId);

  if (error) return { ok: false, code: "DB_ERROR", message: error.message };

  await admin.from("audit_logs").insert({
    user_id: guard.userId,
    actor: guard.username,
    action: input.suspend ? "player.suspended" : "player.reactivated",
    target_type: "player",
    target_id: input.targetUserId,
    details: { reason: input.reason || "" },
  });

  await createNotification({
    userIds: [input.targetUserId],
    category: "punishment",
    priority: "high",
    titleKa: input.suspend ? "ანგარიში შეჩერებულია" : "ანგარიში აღდგენილია",
    titleEn: input.suspend ? "Account Suspended" : "Account Reactivated",
    titleRu: input.suspend ? "Аккаунт приостановлен" : "Аккаунт восстановлен",
    messageKa: input.suspend
      ? `თქვენი ანგარიში შეჩერებულია. მიზეზი: ${input.reason || "წესების დარღვევა"}`
      : "თქვენი ანგარიში კვლავ აქტიურია.",
    messageEn: input.suspend
      ? `Your account has been suspended. Reason: ${input.reason || "Policy violation"}`
      : "Your account has been reactivated.",
    messageRu: input.suspend
      ? `Ваш аккаунт приостановлен. Причина: ${input.reason || "Нарушение правил"}`
      : "Ваш аккаунт снова активен.",
    linkUrl: "/dashboard?tab=punishments",
    createdBy: guard.userId,
    createdByName: guard.username,
  });

  return { ok: true };
}

export async function adminSendGiftAction(input: {
  targetUserId: string;
  itemType: "rank" | "coins" | "product" | "cosmetic";
  itemName: string;
  amount: number;
  message?: string;
}): Promise<ActionResult> {
  const guard = await requireStaffPermission("store.manage");
  if (!guard.ok) return { ok: false, code: guard.code, message: guard.message };

  const admin = createSupabaseAdminClient();
  const { data: target } = await admin
    .from("profiles")
    .select("id, player_uuid, username")
    .eq("id", input.targetUserId)
    .single();
  if (!target) return { ok: false, code: "NOT_FOUND" };

  await admin.from("gifts").insert({
    sender_id: guard.userId,
    sender_name: guard.username,
    recipient_id: target.id,
    recipient_uuid: target.player_uuid,
    item_type: input.itemType,
    item_name: input.itemName,
    amount: Math.max(1, input.amount || 1),
    message: input.message?.trim() || null,
  });

  if (input.itemType === "coins" && input.amount > 0) {
    await admin.rpc("admin_adjust_wallet", {
      p_user_id: target.id,
      p_amount_hc: input.amount,
      p_reason: `Gift from ${guard.username}: ${input.itemName}`,
    });
  }

  await createNotification({
    userIds: [target.id],
    category: "gift",
    priority: "normal",
    titleKa: "თქვენ მიიღეთ საჩუქარი!",
    titleEn: "You Received a Gift!",
    titleRu: "Вы получили подарок!",
    messageKa: `${guard.username}-მა გაჩუქათ ${input.itemName}${input.message ? ` — "${input.message}"` : ""}.`,
    messageEn: `${guard.username} gifted you ${input.itemName}${input.message ? ` — "${input.message}"` : ""}.`,
    messageRu: `${guard.username} подарил вам ${input.itemName}${input.message ? ` — "${input.message}"` : ""}.`,
    linkUrl: "/dashboard?tab=notifications",
    createdBy: guard.userId,
    createdByName: guard.username,
  });

  return { ok: true };
}
