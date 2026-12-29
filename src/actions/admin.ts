"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createNotification } from "./notifications";
import {
  hasPermission,
  normalizeRole,
  requireStaffPermission,
  ROLE_LEVEL,
  type StaffRole,
} from "@/lib/auth/rbac";

export interface AdminResult<T = undefined> {
  ok: boolean;
  code?: string;
  message?: string;
  data?: T;
}

async function logAudit(params: {
  actorId: string;
  actorName: string;
  action: string;
  targetType?: string;
  targetId?: string;
  details?: Record<string, unknown>;
}) {
  const admin = createSupabaseAdminClient();
  await admin.from("audit_logs").insert({
    user_id: params.actorId,
    actor: params.actorName,
    action: params.action,
    target_type: params.targetType ?? null,
    target_id: params.targetId ?? null,
    details: params.details ?? {},
  });
}

// ---------------------------------------------------------------------------
// 1. Overview Metrics (real Supabase aggregates)
// ---------------------------------------------------------------------------
export async function getAdminOverviewAction(): Promise<
  AdminResult<{
    role: StaffRole;
    totalPlayers: number;
    activeBans: number;
    openTickets: number;
    activeSessions: number;
    totalProducts: number;
    totalServers: number;
    onlineServers: number;
    totalNews: number;
    recentLogins24h: number;
  }>
> {
  const guard = await requireStaffPermission("dashboard.access");
  if (!guard.ok) return { ok: false, code: guard.code, message: guard.message };

  const admin = createSupabaseAdminClient();
  const since24h = new Date(Date.now() - 86_400_000).toISOString();

  const [
    playersRes,
    bansRes,
    ticketsRes,
    sessionsRes,
    productsRes,
    serversRes,
    newsRes,
    loginsRes,
  ] = await Promise.all([
    admin.from("profiles").select("id", { count: "exact", head: true }),
    admin
      .from("punishments")
      .select("id", { count: "exact", head: true })
      .eq("is_active", true)
      .in("type", ["ban", "temp_ban", "suspension"]),
    admin
      .from("support_tickets")
      .select("id", { count: "exact", head: true })
      .in("status", ["open", "in_progress"]),
    admin
      .from("launcher_sessions")
      .select("id", { count: "exact", head: true })
      .is("revoked_at", null)
      .gt("expires_at", new Date().toISOString()),
    admin.from("products").select("id", { count: "exact", head: true }),
    admin.from("servers").select("status"),
    admin.from("news_articles").select("id", { count: "exact", head: true }),
    admin
      .from("login_history")
      .select("id", { count: "exact", head: true })
      .eq("success", true)
      .gte("created_at", since24h),
  ]);

  const servers = serversRes.data || [];
  return {
    ok: true,
    data: {
      role: guard.role,
      totalPlayers: playersRes.count ?? 0,
      activeBans: bansRes.count ?? 0,
      openTickets: ticketsRes.count ?? 0,
      activeSessions: sessionsRes.count ?? 0,
      totalProducts: productsRes.count ?? 0,
      totalServers: servers.length,
      onlineServers: servers.filter((s) => s.status === "online").length,
      totalNews: newsRes.count ?? 0,
      recentLogins24h: loginsRes.count ?? 0,
    },
  };
}

// ---------------------------------------------------------------------------
// 2. Players & Search
// ---------------------------------------------------------------------------
export interface AdminPlayerRow {
  id: string;
  playerUuid: string;
  username: string;
  email: string;
  role: StaffRole;
  accountStatus: string;
  rankId: string;
  rankName: string;
  rankColor: string;
  hiveCoins: number;
  lastLoginAt: string | null;
  createdAt: string;
}

export async function listPlayersAction(params?: {
  search?: string;
  roleFilter?: string;
}): Promise<AdminResult<AdminPlayerRow[]>> {
  const guard = await requireStaffPermission("players.view");
  if (!guard.ok) return { ok: false, code: guard.code, message: guard.message };

  const admin = createSupabaseAdminClient();
  let query = admin
    .from("profiles")
    .select("id, player_uuid, username, email, role, account_status, last_login_at, created_at")
    .order("created_at", { ascending: false })
    .limit(100);

  const search = params?.search?.trim();
  if (search) {
    query = query.or(`username.ilike.%${search}%,email.ilike.%${search}%`);
  }
  if (params?.roleFilter && params.roleFilter !== "all") {
    query = query.eq("role", params.roleFilter);
  }

  const { data: profiles, error } = await query;
  if (error) return { ok: false, code: "DB_ERROR", message: error.message };

  const ids = (profiles || []).map((p) => p.id);
  const [walletsRes, ranksRes] = ids.length
    ? await Promise.all([
        admin.from("wallets").select("user_id, balance_hc").in("user_id", ids),
        admin
          .from("player_ranks")
          .select("user_id, rank_id, is_active, expires_at, ranks(name, color, priority)")
          .in("user_id", ids)
          .eq("is_active", true),
      ])
    : [{ data: [] }, { data: [] }];

  const walletMap = new Map<string, number>();
  for (const w of walletsRes.data || []) {
    walletMap.set(w.user_id, Number(w.balance_hc ?? 0));
  }

  const rankMap = new Map<string, { id: string; name: string; color: string; priority: number }>();
  for (const r of ranksRes.data || []) {
    if (r.expires_at && new Date(r.expires_at).getTime() <= Date.now()) continue;
    const rankObj = Array.isArray(r.ranks) ? r.ranks[0] : r.ranks;
    const current = rankMap.get(r.user_id);
    const prio = rankObj?.priority ?? 0;
    if (!current || prio > current.priority) {
      rankMap.set(r.user_id, {
        id: r.rank_id,
        name: rankObj?.name || r.rank_id.toUpperCase(),
        color: rankObj?.color || "#A1A1AA",
        priority: prio,
      });
    }
  }

  return {
    ok: true,
    data: (profiles || []).map((p) => {
      const rk = rankMap.get(p.id) || { id: "default", name: "PLAYER", color: "#A1A1AA" };
      return {
        id: p.id,
        playerUuid: p.player_uuid,
        username: p.username,
        email: p.email,
        role: normalizeRole(p.role),
        accountStatus: p.account_status,
        rankId: rk.id,
        rankName: rk.name,
        rankColor: rk.color,
        hiveCoins: walletMap.get(p.id) ?? 0,
        lastLoginAt: p.last_login_at,
        createdAt: p.created_at,
      };
    }),
  };
}

// ---------------------------------------------------------------------------
// 3. Role Management (Founder ONLY — prevents privilege escalation)
// ---------------------------------------------------------------------------
const UpdateRoleSchema = z.object({
  targetUserId: z.string().uuid(),
  newRole: z.enum(["player", "support", "moderator", "admin", "founder"]),
});

export async function updatePlayerRoleAction(input: unknown): Promise<AdminResult> {
  const guard = await requireStaffPermission("roles.manage");
  if (!guard.ok) return { ok: false, code: guard.code, message: guard.message };

  const parsed = UpdateRoleSchema.safeParse(input);
  if (!parsed.success) return { ok: false, code: "VALIDATION_ERROR", message: "Invalid role parameters." };

  const { targetUserId, newRole } = parsed.data;
  const admin = createSupabaseAdminClient();

  const { data: target } = await admin
    .from("profiles")
    .select("id, username, role")
    .eq("id", targetUserId)
    .single();
  if (!target) return { ok: false, code: "NOT_FOUND", message: "Player not found." };

  const oldRole = normalizeRole(target.role);
  if (oldRole === "founder" && newRole !== "founder") {
    const { count } = await admin
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .eq("role", "founder");
    if ((count ?? 0) <= 1) {
      return { ok: false, code: "LAST_FOUNDER", message: "Cannot demote the last Founder account." };
    }
  }

  const { error } = await admin.from("profiles").update({ role: newRole }).eq("id", targetUserId);
  if (error) return { ok: false, code: "DB_ERROR", message: error.message };

  await logAudit({
    actorId: guard.userId,
    actorName: guard.username,
    action: "role.updated",
    targetType: "profile",
    targetId: targetUserId,
    details: { username: target.username, oldRole, newRole },
  });

  return { ok: true };
}

// ---------------------------------------------------------------------------
// 4. Rank & Hive Coins Management (Admin+)
// ---------------------------------------------------------------------------
export async function listAvailableRanksAction(): Promise<
  AdminResult<Array<{ id: string; name: string; color: string; priority: number }>>
> {
  const guard = await requireStaffPermission("players.view");
  if (!guard.ok) return { ok: false, code: guard.code, message: guard.message };

  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from("ranks")
    .select("id, name, color, priority")
    .order("priority", { ascending: false });

  if (error) return { ok: false, code: "DB_ERROR", message: error.message };
  return { ok: true, data: data || [] };
}

const UpdateRankSchema = z.object({
  targetUserId: z.string().uuid(),
  rankId: z.string().min(1).max(64),
});

export async function updatePlayerRankAction(input: unknown): Promise<AdminResult> {
  const guard = await requireStaffPermission("ranks.manage");
  if (!guard.ok) return { ok: false, code: guard.code, message: guard.message };

  const parsed = UpdateRankSchema.safeParse(input);
  if (!parsed.success) return { ok: false, code: "VALIDATION_ERROR", message: "Invalid rank request." };

  const admin = createSupabaseAdminClient();
  const { data: target } = await admin
    .from("profiles")
    .select("id, player_uuid, username")
    .eq("id", parsed.data.targetUserId)
    .single();
  if (!target) return { ok: false, code: "NOT_FOUND", message: "Player not found." };

  const { data: rankRow } = await admin
    .from("ranks")
    .select("id, name")
    .eq("id", parsed.data.rankId)
    .single();
  if (!rankRow) return { ok: false, code: "NOT_FOUND", message: "Rank not found." };

  // Deactivate previous ranks and grant selected rank
  await admin.from("player_ranks").update({ is_active: false }).eq("user_id", target.id);
  const { error } = await admin.from("player_ranks").upsert(
    {
      user_id: target.id,
      player_uuid: target.player_uuid,
      rank_id: rankRow.id,
      is_active: true,
      granted_by: guard.username,
      granted_at: new Date().toISOString(),
      expires_at: null,
    },
    { onConflict: "user_id,rank_id" }
  );

  if (error) return { ok: false, code: "DB_ERROR", message: error.message };

  await logAudit({
    actorId: guard.userId,
    actorName: guard.username,
    action: "rank.updated",
    targetType: "profile",
    targetId: target.id,
    details: { username: target.username, rankId: rankRow.id, rankName: rankRow.name },
  });

  return { ok: true };
}

const AdjustCoinsSchema = z.object({
  targetUserId: z.string().uuid(),
  deltaHc: z.number().int().min(-1_000_000).max(1_000_000).refine((v) => v !== 0),
  reason: z.string().min(2).max(200),
});

export async function adjustPlayerCoinsAction(input: unknown): Promise<AdminResult<{ balanceHc: number }>> {
  const guard = await requireStaffPermission("coins.manage");
  if (!guard.ok) return { ok: false, code: guard.code, message: guard.message };

  const parsed = AdjustCoinsSchema.safeParse(input);
  if (!parsed.success) return { ok: false, code: "VALIDATION_ERROR", message: "Invalid Hive Coins amount or reason." };

  const admin = createSupabaseAdminClient();
  const { data: target } = await admin
    .from("profiles")
    .select("id, player_uuid, username")
    .eq("id", parsed.data.targetUserId)
    .single();
  if (!target) return { ok: false, code: "NOT_FOUND", message: "Player not found." };

  const { data: wallet } = await admin
    .from("wallets")
    .select("balance_hc, lifetime_earned_hc, lifetime_spent_hc")
    .eq("user_id", target.id)
    .single();

  const current = Number(wallet?.balance_hc ?? 0);
  const next = Math.max(0, current + parsed.data.deltaHc);

  const { error: walletErr } = await admin
    .from("wallets")
    .upsert({
      user_id: target.id,
      player_uuid: target.player_uuid,
      balance_hc: next,
      lifetime_earned_hc: Number(wallet?.lifetime_earned_hc ?? 0) + (parsed.data.deltaHc > 0 ? parsed.data.deltaHc : 0),
      lifetime_spent_hc: Number(wallet?.lifetime_spent_hc ?? 0) + (parsed.data.deltaHc < 0 ? Math.abs(parsed.data.deltaHc) : 0),
    });

  if (walletErr) return { ok: false, code: "DB_ERROR", message: walletErr.message };

  await admin.from("transactions").insert({
    user_id: target.id,
    player_uuid: target.player_uuid,
    type: "admin_adjust",
    amount_hc: parsed.data.deltaHc,
    balance_after_hc: next,
    description: `[${guard.username}] ${parsed.data.reason}`,
  });

  await logAudit({
    actorId: guard.userId,
    actorName: guard.username,
    action: "coins.adjusted",
    targetType: "wallet",
    targetId: target.id,
    details: { username: target.username, deltaHc: parsed.data.deltaHc, balanceAfter: next, reason: parsed.data.reason },
  });

  return { ok: true, data: { balanceHc: next } };
}

// ---------------------------------------------------------------------------
// 5. Punishments (Moderator+)
// ---------------------------------------------------------------------------
const IssuePunishmentSchema = z.object({
  usernameOrId: z.string().min(2).max(120),
  type: z.enum(["warn", "mute", "kick", "temp_ban", "ban", "suspension"]),
  reason: z.string().min(3).max(300),
  durationHours: z.number().int().min(1).max(8760).optional(),
});

export async function listPunishmentsAction(): Promise<
  AdminResult<
    Array<{
      id: string;
      username: string;
      userId: string;
      type: string;
      reason: string;
      issuedBy: string;
      isActive: boolean;
      expiresAt: string | null;
      createdAt: string;
    }>
  >
> {
  const guard = await requireStaffPermission("punishments.manage");
  if (!guard.ok) return { ok: false, code: guard.code, message: guard.message };

  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from("punishments")
    .select("id, user_id, type, reason, issued_by, is_active, expires_at, created_at, profiles(username)")
    .order("created_at", { ascending: false })
    .limit(100);

  if (error) return { ok: false, code: "DB_ERROR", message: error.message };

  return {
    ok: true,
    data: (data || []).map((row) => {
      const prof = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
      return {
        id: row.id,
        userId: row.user_id,
        username: prof?.username || "Unknown",
        type: row.type,
        reason: row.reason,
        issuedBy: row.issued_by,
        isActive: Boolean(row.is_active),
        expiresAt: row.expires_at,
        createdAt: row.created_at,
      };
    }),
  };
}

export async function issuePunishmentAction(input: unknown): Promise<AdminResult> {
  const guard = await requireStaffPermission("punishments.manage");
  if (!guard.ok) return { ok: false, code: guard.code, message: guard.message };

  const parsed = IssuePunishmentSchema.safeParse(input);
  if (!parsed.success) return { ok: false, code: "VALIDATION_ERROR", message: "Invalid punishment input." };

  const admin = createSupabaseAdminClient();
  const query = parsed.data.usernameOrId.includes("-")
    ? admin.from("profiles").select("id, player_uuid, username, role").eq("id", parsed.data.usernameOrId)
    : admin.from("profiles").select("id, player_uuid, username, role").ilike("username", parsed.data.usernameOrId.trim());

  const { data: target } = await query.single();
  if (!target) return { ok: false, code: "NOT_FOUND", message: "Player not found." };

  // Prevent punishing same/higher authority staff
  if (ROLE_LEVEL[normalizeRole(target.role)] >= ROLE_LEVEL[guard.role] && guard.role !== "founder") {
    return { ok: false, code: "FORBIDDEN", message: "Cannot punish a staff member of equal or higher role." };
  }

  const expiresAt =
    parsed.data.type === "temp_ban" || (parsed.data.type === "mute" && parsed.data.durationHours)
      ? new Date(Date.now() + (parsed.data.durationHours ?? 24) * 3_600_000).toISOString()
      : null;

  const isInstant = parsed.data.type === "kick" || parsed.data.type === "warn";

  const { error } = await admin.from("punishments").insert({
    user_id: target.id,
    player_uuid: target.player_uuid,
    type: parsed.data.type,
    reason: parsed.data.reason.trim(),
    issued_by: guard.username,
    is_active: !isInstant,
    expires_at: expiresAt,
  });

  if (error) return { ok: false, code: "DB_ERROR", message: error.message };

  // Immediately revoke launcher & game sessions on ban / suspension / kick
  if (["ban", "temp_ban", "suspension", "kick"].includes(parsed.data.type)) {
    const nowIso = new Date().toISOString();
    await Promise.all([
      admin.from("launcher_sessions").update({ revoked_at: nowIso }).eq("user_id", target.id).is("revoked_at", null),
      admin.from("game_sessions").update({ revoked_at: nowIso }).eq("user_id", target.id).is("revoked_at", null),
    ]);
  }

  if (["ban", "temp_ban", "suspension"].includes(parsed.data.type)) {
    await admin
      .from("profiles")
      .update({ account_status: parsed.data.type === "suspension" ? "suspended" : "banned" })
      .eq("id", target.id);
  }

  await logAudit({
    actorId: guard.userId,
    actorName: guard.username,
    action: `punishment.${parsed.data.type}`,
    targetType: "profile",
    targetId: target.id,
    details: { username: target.username, reason: parsed.data.reason, expiresAt },
  });

  return { ok: true };
}

export async function revokePunishmentAction(punishmentId: string, reason?: string): Promise<AdminResult> {
  const guard = await requireStaffPermission("punishments.manage");
  if (!guard.ok) return { ok: false, code: guard.code, message: guard.message };

  const cleanReason = (reason || "").trim();
  if (cleanReason.length < 2) {
    return { ok: false, code: "REASON_REQUIRED", message: "A reason is required to revoke a punishment." };
  }

  const admin = createSupabaseAdminClient();
  const { data: row } = await admin
    .from("punishments")
    .select("id, user_id, type")
    .eq("id", punishmentId)
    .single();
  if (!row) return { ok: false, code: "NOT_FOUND", message: "Punishment not found." };

  const nowIso = new Date().toISOString();
  const { error } = await admin
    .from("punishments")
    .update({
      is_active: false,
      revoked_by: guard.username,
      revoked_at: nowIso,
      revoke_reason: cleanReason,
    })
    .eq("id", punishmentId);
  if (error) return { ok: false, code: "DB_ERROR", message: error.message };

  // Restore account_status if no other active ban/suspension exists
  const { data: stillBanned } = await admin.rpc("has_active_punishment", { p_user_id: row.user_id });
  if (!stillBanned) {
    await admin.from("profiles").update({ account_status: "active" }).eq("id", row.user_id);
  }

  await logAudit({
    actorId: guard.userId,
    actorName: guard.username,
    action: "punishment.revoked",
    targetType: "punishment",
    targetId: punishmentId,
    details: { userId: row.user_id, type: row.type, revokeReason: cleanReason },
  });

  await createNotification({
    userIds: [row.user_id],
    category: "punishment",
    priority: "normal",
    titleKa: "სასჯელი მოხსნილია",
    titleEn: "Punishment Revoked",
    titleRu: "Наказание снято",
    messageKa: `თქვენი ${String(row.type).toUpperCase()} მოხსნილია ${guard.username}-ის მიერ. მიზეზი: ${cleanReason}`,
    messageEn: `Your ${String(row.type).toUpperCase()} was revoked by ${guard.username}. Reason: ${cleanReason}`,
    messageRu: `Ваше наказание (${String(row.type).toUpperCase()}) снято администратором ${guard.username}. Причина: ${cleanReason}`,
    linkUrl: "/dashboard?tab=notifications",
    createdBy: guard.userId,
    createdByName: guard.username,
  });

  return { ok: true };
}

// ---------------------------------------------------------------------------
// 6. Support Tickets (Support+)
// ---------------------------------------------------------------------------
export async function listSupportTicketsAction(): Promise<
  AdminResult<
    Array<{
      id: string;
      username: string;
      subject: string;
      message: string;
      status: string;
      staffResponse: string | null;
      createdAt: string;
    }>
  >
> {
  const guard = await requireStaffPermission("support.manage");
  if (!guard.ok) return { ok: false, code: guard.code, message: guard.message };

  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from("support_tickets")
    .select("id, username, subject, message, status, staff_response, created_at")
    .order("created_at", { ascending: false })
    .limit(100);

  if (error) return { ok: false, code: "DB_ERROR", message: error.message };

  return {
    ok: true,
    data: (data || []).map((t) => ({
      id: t.id,
      username: t.username,
      subject: t.subject,
      message: t.message,
      status: t.status,
      staffResponse: t.staff_response,
      createdAt: t.created_at,
    })),
  };
}

export async function updateSupportTicketAction(input: {
  ticketId: string;
  status: "open" | "in_progress" | "resolved" | "closed";
  staffResponse?: string;
}): Promise<AdminResult> {
  const guard = await requireStaffPermission("support.manage");
  if (!guard.ok) return { ok: false, code: guard.code, message: guard.message };

  const admin = createSupabaseAdminClient();
  const { error } = await admin
    .from("support_tickets")
    .update({
      status: input.status,
      staff_response: input.staffResponse?.trim() || null,
      assigned_to: guard.userId,
      updated_at: new Date().toISOString(),
    })
    .eq("id", input.ticketId);

  if (error) return { ok: false, code: "DB_ERROR", message: error.message };

  await logAudit({
    actorId: guard.userId,
    actorName: guard.username,
    action: "ticket.updated",
    targetType: "support_ticket",
    targetId: input.ticketId,
    details: { status: input.status },
  });

  return { ok: true };
}

// ---------------------------------------------------------------------------
// 7. Servers Management (Admin+)
// ---------------------------------------------------------------------------
export async function listAdminServersAction(): Promise<
  AdminResult<
    Array<{
      id: string;
      name: string;
      modpack: string;
      version: string;
      status: "online" | "offline" | "maintenance";
      playersOnline: number;
      playersMax: number;
      tps: number;
      serverHost: string | null;
      manifestUrl: string | null;
    }>
  >
> {
  const guard = await requireStaffPermission("servers.manage");
  if (!guard.ok) return { ok: false, code: guard.code, message: guard.message };

  const admin = createSupabaseAdminClient();
  const { data, error } = await admin.from("servers").select("*").order("id");
  if (error) return { ok: false, code: "DB_ERROR", message: error.message };

  return {
    ok: true,
    data: (data || []).map((s) => ({
      id: s.id,
      name: s.name,
      modpack: s.modpack,
      version: s.version,
      status: s.status,
      playersOnline: Number(s.players_online ?? 0),
      playersMax: Number(s.players_max ?? 150),
      tps: Number(s.tps ?? 20),
      serverHost: s.server_host,
      manifestUrl: s.manifest_url,
    })),
  };
}

export async function updateServerAction(input: {
  id: string;
  status: "online" | "offline" | "maintenance";
  playersMax: number;
  serverHost?: string;
  manifestUrl?: string;
}): Promise<AdminResult> {
  const guard = await requireStaffPermission("servers.manage");
  if (!guard.ok) return { ok: false, code: guard.code, message: guard.message };

  const admin = createSupabaseAdminClient();
  const { error } = await admin
    .from("servers")
    .update({
      status: input.status,
      players_max: input.playersMax,
      server_host: input.serverHost?.trim() || null,
      manifest_url: input.manifestUrl?.trim() || null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", input.id);

  if (error) return { ok: false, code: "DB_ERROR", message: error.message };

  await logAudit({
    actorId: guard.userId,
    actorName: guard.username,
    action: "server.updated",
    targetType: "server",
    targetId: input.id,
    details: { status: input.status, playersMax: input.playersMax },
  });

  return { ok: true };
}

// ---------------------------------------------------------------------------
// 8. Store Products Management (Admin+) — Advanced Fields & Rank Variants
// ---------------------------------------------------------------------------
export interface AdminProductVariant {
  id?: string;
  durationType: "monthly" | "lifetime" | "temporary" | "one_time";
  durationDays: number | null;
  priceHc: number;
  discountPriceHc: number | null;
  priceGel: number;
  isActive: boolean;
}

export interface AdminProductRow {
  id: string;
  category: string;
  rankId: string | null;
  nameKa: string;
  nameEn: string;
  nameRu: string;
  descriptionKa: string;
  imageUrl: string | null;
  priceHc: number;
  discountPriceHc: number | null;
  priceGel: number;
  isActive: boolean;
  color: string;
  purchaseType: string;
  targetServerId: string | null;
  stockQuantity: number | null;
  maxPerPlayer: number | null;
  durationDays: number | null;
  availableFrom: string | null;
  availableUntil: string | null;
  deliveryCommands: string[];
  variants: AdminProductVariant[];
}

export async function listAdminProductsAction(): Promise<AdminResult<AdminProductRow[]>> {
  const guard = await requireStaffPermission("store.manage");
  if (!guard.ok) return { ok: false, code: guard.code, message: guard.message };

  const admin = createSupabaseAdminClient();
  const [{ data, error }, { data: variantsData }] = await Promise.all([
    admin.from("products").select("*").order("category").order("price_hc"),
    admin.from("product_variants").select("*").order("sort_order"),
  ]);
  if (error) return { ok: false, code: "DB_ERROR", message: error.message };

  const variantMap = new Map<string, AdminProductVariant[]>();
  for (const v of variantsData || []) {
    const list = variantMap.get(v.product_id) || [];
    list.push({
      id: v.id,
      durationType: v.duration_type,
      durationDays: v.duration_days ?? null,
      priceHc: Number(v.price_hc ?? 0),
      discountPriceHc: v.discount_price_hc !== null && v.discount_price_hc !== undefined ? Number(v.discount_price_hc) : null,
      priceGel: Number(v.price_gel ?? 0),
      isActive: Boolean(v.is_active),
    });
    variantMap.set(v.product_id, list);
  }

  return {
    ok: true,
    data: (data || []).map((p) => ({
      id: p.id,
      category: p.category,
      rankId: p.grants_rank_id ?? p.rank_id ?? null,
      nameKa: p.name_ka,
      nameEn: p.name_en,
      nameRu: p.name_ru,
      descriptionKa: p.description_ka || "",
      imageUrl: p.image_url || null,
      priceHc: Number(p.price_hc ?? 0),
      discountPriceHc: p.discount_price_hc !== null && p.discount_price_hc !== undefined ? Number(p.discount_price_hc) : null,
      priceGel: Number(p.price_gel ?? 0),
      isActive: Boolean(p.is_active),
      color: p.color || "#FFB800",
      purchaseType: p.purchase_type || "repeatable",
      targetServerId: p.target_server_id || null,
      stockQuantity: p.stock_quantity ?? null,
      maxPerPlayer: p.max_per_player ?? null,
      durationDays: p.duration_days ?? null,
      availableFrom: p.available_from || null,
      availableUntil: p.available_until || null,
      deliveryCommands: Array.isArray(p.delivery_commands) ? p.delivery_commands.map(String) : [],
      variants: variantMap.get(p.id) || [],
    })),
  };
}

export async function toggleProductActiveAction(productId: string, isActive: boolean): Promise<AdminResult> {
  const guard = await requireStaffPermission("store.manage");
  if (!guard.ok) return { ok: false, code: guard.code, message: guard.message };

  const admin = createSupabaseAdminClient();
  const { error } = await admin
    .from("products")
    .update({ is_active: isActive, updated_at: new Date().toISOString() })
    .eq("id", productId);
  if (error) return { ok: false, code: "DB_ERROR", message: error.message };

  await logAudit({
    actorId: guard.userId,
    actorName: guard.username,
    action: "product.toggled",
    targetType: "product",
    targetId: productId,
    details: { isActive },
  });

  revalidatePath("/store");
  revalidatePath("/api/v1/store/products");
  return { ok: true };
}


export async function deleteProductAction(productId: string): Promise<AdminResult> {
  const guard = await requireStaffPermission("store.manage");
  if (!guard.ok) return { ok: false, code: guard.code, message: guard.message };

  const admin = createSupabaseAdminClient();
  // Safely delete product (purchase history is preserved via on delete set null)
  const { error } = await admin.from("products").delete().eq("id", productId);
  if (error) {
    // Fallback to deactivate if a legacy FK constraint blocks hard delete
    const { error: deactErr } = await admin
      .from("products")
      .update({ is_active: false, updated_at: new Date().toISOString() })
      .eq("id", productId);
    if (deactErr) return { ok: false, code: "DB_ERROR", message: error.message };
  }

  await logAudit({
    actorId: guard.userId,
    actorName: guard.username,
    action: "product.deleted",
    targetType: "product",
    targetId: productId,
  });

  revalidatePath("/store");
  revalidatePath("/api/v1/store/products");
  return { ok: true };
}

export async function upsertProductAction(input: {
  id: string;
  category: "ranks" | "coins" | "keys" | "cosmetics" | "services";
  rankId?: string | null;
  nameKa: string;
  nameEn: string;
  nameRu: string;
  descriptionKa?: string;
  imageUrl?: string | null;
  priceHc: number;
  discountPriceHc?: number | null;
  priceGel: number;
  color: string;
  isActive?: boolean;
  purchaseType?: "one_time" | "repeatable" | "temporary" | "monthly" | "lifetime" | "limited";
  targetServerId?: string | null;
  stockQuantity?: number | null;
  maxPerPlayer?: number | null;
  durationDays?: number | null;
  availableFrom?: string | null;
  availableUntil?: string | null;
  deliveryCommands?: string[];
  monthlyPriceHc?: number | null;
  monthlyDiscountHc?: number | null;
  lifetimePriceHc?: number | null;
  lifetimeDiscountHc?: number | null;
}): Promise<AdminResult> {
  const guard = await requireStaffPermission("store.manage");
  if (!guard.ok) return { ok: false, code: guard.code, message: guard.message };

  const cleanId = input.id.trim().toLowerCase().replace(/[^a-z0-9_-]/g, "-");
  const admin = createSupabaseAdminClient();
  const { error } = await admin.from("products").upsert({
    id: cleanId,
    category: input.category,
    grants_rank_id: input.rankId || null,
    name_ka: input.nameKa.trim(),
    name_en: input.nameEn.trim() || input.nameKa.trim(),
    name_ru: input.nameRu.trim() || input.nameKa.trim(),
    description_ka: input.descriptionKa?.trim() || "",
    image_url: input.imageUrl?.trim() || null,
    price_hc: Math.max(0, Math.round(input.priceHc)),
    discount_price_hc:
      typeof input.discountPriceHc === "number" && input.discountPriceHc >= 0
        ? Math.round(input.discountPriceHc)
        : null,
    price_gel: Math.max(0, Number(input.priceGel)),
    color: input.color || "#FFB800",
    is_active: input.isActive !== undefined ? input.isActive : true,
    purchase_type: input.purchaseType || "repeatable",
    target_server_id: input.targetServerId?.trim() || null,
    stock_quantity: typeof input.stockQuantity === "number" ? input.stockQuantity : null,
    max_per_player: typeof input.maxPerPlayer === "number" ? input.maxPerPlayer : null,
    duration_days: typeof input.durationDays === "number" ? input.durationDays : null,
    available_from: input.availableFrom || null,
    available_until: input.availableUntil || null,
    delivery_commands: Array.isArray(input.deliveryCommands)
      ? input.deliveryCommands.map((c) => c.trim()).filter(Boolean)
      : [],
    updated_at: new Date().toISOString(),
  });

  if (error) return { ok: false, code: "DB_ERROR", message: error.message };

  // Upsert Monthly & Lifetime rank variants if provided
  if (typeof input.monthlyPriceHc === "number" && input.monthlyPriceHc > 0) {
    await admin.from("product_variants").upsert(
      {
        product_id: cleanId,
        label_ka: "თვიური (30 დღე)",
        label_en: "Monthly (30 days)",
        label_ru: "Месяц (30 дней)",
        duration_type: "monthly",
        duration_days: 30,
        price_hc: Math.round(input.monthlyPriceHc),
        discount_price_hc:
          typeof input.monthlyDiscountHc === "number" && input.monthlyDiscountHc >= 0
            ? Math.round(input.monthlyDiscountHc)
            : null,
        price_gel: Math.max(0, Number((input.monthlyPriceHc / 100).toFixed(2))),
        is_active: true,
        sort_order: 1,
      },
      { onConflict: "product_id,duration_type" }
    );
  }

  if (typeof input.lifetimePriceHc === "number" && input.lifetimePriceHc > 0) {
    await admin.from("product_variants").upsert(
      {
        product_id: cleanId,
        label_ka: "სამუდამო",
        label_en: "Lifetime",
        label_ru: "Навсегда",
        duration_type: "lifetime",
        duration_days: null,
        price_hc: Math.round(input.lifetimePriceHc),
        discount_price_hc:
          typeof input.lifetimeDiscountHc === "number" && input.lifetimeDiscountHc >= 0
            ? Math.round(input.lifetimeDiscountHc)
            : null,
        price_gel: Math.max(0, Number((input.lifetimePriceHc / 100).toFixed(2))),
        is_active: true,
        sort_order: 2,
      },
      { onConflict: "product_id,duration_type" }
    );
  }

  await logAudit({
    actorId: guard.userId,
    actorName: guard.username,
    action: "product.saved",
    targetType: "product",
    targetId: cleanId,
    details: { category: input.category, priceHc: input.priceHc, purchaseType: input.purchaseType },
  });

  revalidatePath("/store");
  revalidatePath("/api/v1/store/products");
  return { ok: true };
}

// ---------------------------------------------------------------------------
// 9. News & Announcements CMS (Admin+)
// ---------------------------------------------------------------------------
export async function listAdminNewsAction(): Promise<
  AdminResult<
    Array<{
      id: string;
      slug: string;
      category: string;
      titleKa: string;
      titleEn: string;
      titleRu: string;
      excerptKa: string;
      contentKa: string;
      authorName: string;
      isPublished: boolean;
      publishedAt: string;
    }>
  >
> {
  const guard = await requireStaffPermission("news.manage");
  if (!guard.ok) return { ok: false, code: guard.code, message: guard.message };

  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from("news_articles")
    .select("*")
    .order("published_at", { ascending: false })
    .limit(50);

  if (error) return { ok: false, code: "DB_ERROR", message: error.message };

  return {
    ok: true,
    data: (data || []).map((n) => ({
      id: n.id,
      slug: n.slug,
      category: n.category,
      titleKa: n.title_ka,
      titleEn: n.title_en,
      titleRu: n.title_ru,
      excerptKa: n.excerpt_ka,
      contentKa: n.content_ka,
      authorName: n.author_name,
      isPublished: Boolean(n.is_published),
      publishedAt: n.published_at,
    })),
  };
}

export async function createNewsAction(input: {
  slug: string;
  category: "updates" | "announcements" | "events" | "maintenance";
  titleKa: string;
  titleEn: string;
  titleRu: string;
  excerptKa: string;
  contentKa: string;
}): Promise<AdminResult> {
  const guard = await requireStaffPermission("news.manage");
  if (!guard.ok) return { ok: false, code: guard.code, message: guard.message };

  const admin = createSupabaseAdminClient();
  const safeSlug = input.slug.trim().toLowerCase().replace(/[^a-z0-9-]/g, "-");
  const { error } = await admin.from("news_articles").insert({
    slug: safeSlug,
    category: input.category,
    title_ka: input.titleKa.trim(),
    title_en: input.titleEn.trim() || input.titleKa.trim(),
    title_ru: input.titleRu.trim() || input.titleKa.trim(),
    excerpt_ka: input.excerptKa.trim(),
    excerpt_en: input.excerptKa.trim(),
    excerpt_ru: input.excerptKa.trim(),
    content_ka: input.contentKa.trim(),
    content_en: input.contentKa.trim(),
    content_ru: input.contentKa.trim(),
    author_id: guard.userId,
    author_name: guard.username,
    is_published: true,
  });

  if (error) return { ok: false, code: "DB_ERROR", message: error.message };

  await logAudit({
    actorId: guard.userId,
    actorName: guard.username,
    action: "news.created",
    targetType: "news_article",
    targetId: safeSlug,
    details: { category: input.category, titleKa: input.titleKa },
  });

  return { ok: true };
}

export async function deleteNewsAction(id: string): Promise<AdminResult> {
  const guard = await requireStaffPermission("news.manage");
  if (!guard.ok) return { ok: false, code: guard.code, message: guard.message };

  const admin = createSupabaseAdminClient();
  const { error } = await admin.from("news_articles").delete().eq("id", id);
  if (error) return { ok: false, code: "DB_ERROR", message: error.message };

  await logAudit({
    actorId: guard.userId,
    actorName: guard.username,
    action: "news.deleted",
    targetType: "news_article",
    targetId: id,
  });

  return { ok: true };
}

// ---------------------------------------------------------------------------
// 10. Audit Logs (Admin+ / Founder)
// ---------------------------------------------------------------------------
export async function listAuditLogsAction(): Promise<
  AdminResult<
    Array<{
      id: string;
      actor: string;
      action: string;
      targetType: string | null;
      targetId: string | null;
      details: Record<string, unknown>;
      createdAt: string;
    }>
  >
> {
  const guard = await requireStaffPermission("audit.view");
  if (!guard.ok) return { ok: false, code: guard.code, message: guard.message };

  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from("audit_logs")
    .select("id, actor, action, target_type, target_id, details, created_at")
    .order("created_at", { ascending: false })
    .limit(120);

  if (error) return { ok: false, code: "DB_ERROR", message: error.message };

  return {
    ok: true,
    data: (data || []).map((l) => ({
      id: l.id,
      actor: l.actor,
      action: l.action,
      targetType: l.target_type,
      targetId: l.target_id,
      details: (l.details || {}) as Record<string, unknown>,
      createdAt: l.created_at,
    })),
  };
}
