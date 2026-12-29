"use server";

import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { requireStaffPermission } from "@/lib/auth/rbac";
import { hasPermission, normalizeRole, type StaffRole } from "@/lib/auth/roles";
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
  ipInfo: {
    registrationIp: string | null;
    lastLoginIp: string | null;
    recentLogins: Array<{
      id: string;
      ipAddress: string | null;
      source: string;
      success: boolean;
      createdAt: string;
    }>;
  } | null;
  purchases: Array<{ id: string; itemName: string; priceHC: number; status: string; createdAt: string }>;
  transactions: Array<{ id: string; amount: number; type: string; description: string; createdAt: string }>;
  gifts: Array<{ id: string; itemName: string; itemType: string; senderName: string; message: string | null; createdAt: string }>;
  punishments: Array<{
    id: string;
    type: string;
    reason: string;
    issuedBy: string;
    revokedBy: string | null;
    revokedAt: string | null;
    revokeReason: string | null;
    serverScope: string;
    isActive: boolean;
    expiresAt: string | null;
    createdAt: string;
  }>;
  deliveries: Array<{ id: string; itemName: string; status: string; lastError: string | null; createdAt: string }>;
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

  const canViewIp = hasPermission(guard.role, "audit.view"); // Admin & Founder only

  const [
    walletRes,
    ranksRes,
    purchasesRes,
    txRes,
    giftsRes,
    punishRes,
    delivRes,
    auditRes,
    loginsRes,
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
    admin.from("audit_logs").select("*").eq("target_id", userId).order("created_at", { ascending: false }).limit(25),
    canViewIp
      ? admin.from("login_history").select("id, ip_address, source, success, created_at").eq("user_id", userId).order("created_at", { ascending: false }).limit(15)
      : Promise.resolve({ data: [] }),
  ]);

  if (canViewIp) {
    await admin.from("audit_logs").insert({
      user_id: guard.userId,
      actor: guard.username,
      action: "player.ip_viewed",
      target_type: "profile",
      target_id: userId,
      details: { username: profile.username },
    });
  }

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

  const recentLogins = (loginsRes.data || []).map((l) => ({
    id: l.id,
    ipAddress: l.ip_address || null,
    source: l.source || "website",
    success: Boolean(l.success),
    createdAt: l.created_at,
  }));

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
      ipInfo: canViewIp
        ? {
            registrationIp: profile.registration_ip || recentLogins[recentLogins.length - 1]?.ipAddress || null,
            lastLoginIp: profile.last_login_ip || recentLogins[0]?.ipAddress || null,
            recentLogins,
          }
        : null,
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
        message: g.message || null,
        createdAt: g.created_at,
      })),
      punishments: (punishRes.data || []).map((p) => ({
        id: p.id,
        type: p.type,
        reason: p.reason || "",
        issuedBy: p.issued_by || "Staff",
        revokedBy: p.revoked_by || null,
        revokedAt: p.revoked_at || null,
        revokeReason: p.revoke_reason || null,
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
  const patch = input.kind === "skin" ? { active_skin_url: null } : { active_cape_url: null };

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
    linkUrl: "/dashboard?tab=notifications",
    createdBy: guard.userId,
    createdByName: guard.username,
  });

  return { ok: true };
}

export async function adminSendGiftAction(input: {
  targetUserId: string;
  itemType: "rank" | "coins" | "product" | "cosmetic" | "key" | "item";
  itemId?: string | null;
  itemName: string;
  amount: number;
  durationDays?: number | null;
  targetServerId?: string | null;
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

  const mappedGiftType = ["rank", "coins", "product", "cosmetic"].includes(input.itemType)
    ? input.itemType
    : "product";

  const qty = Math.max(1, Number(input.amount || 1));
  await admin.from("gifts").insert({
    sender_id: guard.userId,
    sender_name: guard.username,
    recipient_id: target.id,
    recipient_uuid: target.player_uuid,
    item_type: mappedGiftType,
    item_id: input.itemId || null,
    item_name: input.itemName,
    amount: qty,
    message: input.message?.trim() || null,
  });

  // Coins gift: credit wallet directly
  if (input.itemType === "coins" && qty > 0) {
    const { data: w } = await admin.from("wallets").select("balance_hc").eq("user_id", target.id).single();
    const nextBal = Number(w?.balance_hc ?? 0) + qty;
    await admin.from("wallets").upsert({ user_id: target.id, balance_hc: nextBal, updated_at: new Date().toISOString() });
    await admin.from("wallet_transactions").insert({
      user_id: target.id,
      amount_hc: qty,
      type: "gift",
      description: `Gift from ${guard.username}: ${input.itemName}`,
    });
  }

  // Rank gift: activate or extend rank subscription
  if (input.itemType === "rank" && input.itemId) {
    const isLifetime = !input.durationDays;
    const expiresAt = isLifetime ? null : new Date(Date.now() + (input.durationDays || 30) * 86_400_000).toISOString();
    await admin.from("player_ranks").upsert(
      {
        user_id: target.id,
        player_uuid: target.player_uuid,
        rank_id: input.itemId,
        is_active: true,
        granted_by: guard.username,
        expires_at: expiresAt,
      },
      { onConflict: "user_id,rank_id" }
    );
    await admin.from("purchase_deliveries").insert({
      idempotency_key: `gift:${target.id}:${Date.now()}`,
      user_id: target.id,
      player_uuid: target.player_uuid,
      username: target.username,
      item_name: `${input.itemName} (Gift)`,
      target_server_id: input.targetServerId || null,
      delivery_type: "command",
      commands: [
        isLifetime
          ? `lp user ${target.player_uuid} parent add ${input.itemId}`
          : `lp user ${target.player_uuid} parent addtemp ${input.itemId} ${input.durationDays}d`,
      ],
      status: "pending",
    });
  }

  // Non-coin, non-rank rewards queue for in-game delivery
  if (!["coins", "rank"].includes(input.itemType)) {
    await admin.from("purchase_deliveries").insert({
      idempotency_key: `gift:${target.id}:${Date.now()}`,
      user_id: target.id,
      player_uuid: target.player_uuid,
      username: target.username,
      product_id: input.itemId || null,
      item_name: qty > 1 ? `${input.itemName} x${qty}` : input.itemName,
      target_server_id: input.targetServerId || null,
      delivery_type: "entitlement",
      commands: [],
      status: "pending",
    });
  }

  await admin.from("audit_logs").insert({
    user_id: guard.userId,
    actor: guard.username,
    action: "player.gifted",
    target_type: "profile",
    target_id: target.id,
    details: {
      itemType: input.itemType,
      itemName: input.itemName,
      amount: qty,
      durationDays: input.durationDays || null,
      targetServerId: input.targetServerId || "network",
      message: input.message || null,
    },
  });

  await createNotification({
    userIds: [target.id],
    category: "gift",
    priority: "normal",
    titleKa: "თქვენ მიიღეთ საჩუქარი!",
    titleEn: "You Received a Gift!",
    titleRu: "Вы получили подарок!",
    messageKa: `${guard.username}-მა გაჩუქათ ${input.itemName}${qty > 1 ? ` x${qty}` : ""}${input.message ? ` — "${input.message}"` : ""}.`,
    messageEn: `${guard.username} gifted you ${input.itemName}${qty > 1 ? ` x${qty}` : ""}${input.message ? ` — "${input.message}"` : ""}.`,
    messageRu: `${guard.username} подарил вам ${input.itemName}${qty > 1 ? ` x${qty}` : ""}${input.message ? ` — "${input.message}"` : ""}.`,
    linkUrl: "/dashboard?tab=notifications",
    createdBy: guard.userId,
    createdByName: guard.username,
  });

  return { ok: true };
}
