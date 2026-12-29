"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  Loader2,
  ShieldAlert,
  Gavel,
  Gift,
  RotateCcw,
  Ban,
  CheckCircle,
  Coins,
  Crown,
  AlertTriangle,
  Calendar,
  Clock,
} from "lucide-react";
import MinecraftAvatar from "@/components/MinecraftAvatar";
import { useApp } from "@/context/AppContext";
import { hasPermission, normalizeRole, ROLE_META } from "@/lib/auth/roles";
import {
  adjustPlayerCoinsAction,
  issuePunishmentAction,
  listAvailableRanksAction,
  revokePunishmentAction,
  updatePlayerRankAction,
} from "@/actions/admin";
import {
  adminResetPlayerCosmeticAction,
  adminSendGiftAction,
  adminToggleSuspendPlayerAction,
  getAdminPlayerDossierAction,
  type AdminPlayerDossier,
} from "@/actions/adminPlayerDetail";

type DetailTab = "punishments" | "purchases" | "deliveries" | "gifts" | "audit";

export default function AdminPlayerDetailsPage() {
  const params = useParams<{ id: string }>();
  const userId = String(params?.id || "");
  const { user, authLoading, locale, pushToast } = useApp();

  const [dossier, setDossier] = useState<AdminPlayerDossier | null>(null);
  const [ranks, setRanks] = useState<Array<{ id: string; name: string; color: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [tab, setTab] = useState<DetailTab>("punishments");

  // Punishment form state
  const [punishType, setPunishType] = useState<"warn" | "mute" | "kick" | "temp_ban" | "ban" | "suspension">("warn");
  const [punishHours, setPunishHours] = useState("24");
  const [punishReason, setPunishReason] = useState("");
  const [submittingPunish, setSubmittingPunish] = useState(false);

  // Coin adjustment form state
  const [coinDelta, setCoinDelta] = useState("");
  const [coinReason, setCoinReason] = useState("");

  const role = normalizeRole(user?.role);
  const can = (perm: Parameters<typeof hasPermission>[1]) => hasPermission(role, perm);

  const load = useCallback(async () => {
    if (!userId) return;
    setLoading(true);
    setErrorMsg(null);
    const [dossierRes, ranksRes] = await Promise.all([
      getAdminPlayerDossierAction(userId),
      can("ranks.manage") ? listAvailableRanksAction() : Promise.resolve({ ok: true, data: [] }),
    ]);

    if (!dossierRes.ok || !dossierRes.data) {
      setErrorMsg(dossierRes.message || "Failed to load player profile.");
      setLoading(false);
      return;
    }

    setDossier(dossierRes.data);
    if (ranksRes.ok && Array.isArray(ranksRes.data)) setRanks(ranksRes.data);
    setLoading(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, role]);

  useEffect(() => {
    if (!authLoading && user && can("players.view")) {
      void load();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authLoading, user, userId]);

  if (authLoading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-[#FFB800]" />
      </div>
    );
  }

  if (!user || !can("players.view")) {
    return (
      <main className="mx-auto max-w-2xl px-4 py-20 text-center space-y-4">
        <AlertTriangle className="mx-auto h-10 w-10 text-rose-400" />
        <h1 className="text-xl font-bold text-white">Access Denied</h1>
        <p className="text-sm text-zinc-400">You do not have permission to view player profiles.</p>
        <Link href="/admin" className="inline-flex items-center gap-2 rounded-lg bg-[#FFB800] px-4 py-2 text-sm font-bold text-black">
          <ArrowLeft className="h-4 w-4" /> Back to Admin Dashboard
        </Link>
      </main>
    );
  }

  const handleIssuePunishment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dossier || punishReason.trim().length < 2) return;
    setSubmittingPunish(true);
    const res = await issuePunishmentAction({
      usernameOrId: dossier.profile.id,
      type: punishType,
      reason: punishReason.trim(),
      durationHours: punishType === "temp_ban" || punishType === "mute" ? Number(punishHours) || 24 : undefined,
    });
    setSubmittingPunish(false);
    if (!res.ok) {
      pushToast(res.message || "Failed to issue punishment", "error");
      return;
    }
    pushToast("Punishment issued.", "success");
    setPunishReason("");
    void load();
  };

  const handleRevoke = async (punishmentId: string) => {
    const reason = prompt("Enter reason for revoking this punishment (required):");
    if (!reason || reason.trim().length < 2) {
      pushToast("A revocation reason is required.", "error");
      return;
    }
    const res = await revokePunishmentAction(punishmentId, reason.trim());
    if (!res.ok) {
      pushToast(res.message || "Failed to revoke punishment", "error");
      return;
    }
    pushToast("Punishment revoked.", "success");
    void load();
  };

  const handleAdjustCoins = async (e: React.FormEvent) => {
    e.preventDefault();
    const delta = parseInt(coinDelta, 10);
    if (!Number.isFinite(delta) || delta === 0 || coinReason.trim().length < 2) return;
    const res = await adjustPlayerCoinsAction({
      targetUserId: userId,
      deltaHc: delta,
      reason: coinReason.trim(),
    });
    if (!res.ok) {
      pushToast(res.message || "Failed to adjust coins", "error");
      return;
    }
    pushToast("Hive Coins updated.", "success");
    setCoinDelta("");
    setCoinReason("");
    void load();
  };

  const handleRankChange = async (rankId: string) => {
    if (!rankId) return;
    const res = await updatePlayerRankAction({ targetUserId: userId, rankId });
    pushToast(res.ok ? "Rank updated." : res.message || "Failed", res.ok ? "success" : "error");
    if (res.ok) void load();
  };

  const handleReset = async (kind: "skin" | "cape") => {
    if (!confirm(`Reset this player's ${kind}?`)) return;
    const res = await adminResetPlayerCosmeticAction({ targetUserId: userId, kind });
    pushToast(res.ok ? `${kind} reset.` : res.message || "Failed", res.ok ? "success" : "error");
    if (res.ok) void load();
  };

  const handleSuspend = async () => {
    if (!dossier) return;
    const suspend = dossier.profile.accountStatus !== "suspended";
    if (!confirm(`${suspend ? "Suspend" : "Reactivate"} ${dossier.profile.username}?`)) return;
    const res = await adminToggleSuspendPlayerAction({ targetUserId: userId, suspend });
    pushToast(res.ok ? "Account status updated." : res.message || "Failed", res.ok ? "success" : "error");
    if (res.ok) void load();
  };

  const handleQuickGift = async () => {
    const itemType = (prompt("Gift type (coins, rank, key, cosmetic, product, item):", "coins") || "").trim().toLowerCase() as
      | "rank" | "coins" | "product" | "cosmetic" | "key" | "item";
    if (!["coins", "rank", "key", "cosmetic", "product", "item"].includes(itemType)) return;
    const itemName = (prompt("Item / Rank / Reward Name:", itemType === "coins" ? "Hive Coins Gift" : "Honey Crate Key") || "").trim();
    if (!itemName) return;
    const amount = Math.max(1, Number(prompt("Quantity / HC Amount:", itemType === "coins" ? "100" : "1") || 1));
    const itemId = itemType === "rank" ? (prompt("Rank ID (nectar, pollen, honey, amber, royal, hive+):", "nectar") || "").trim() || null : null;
    const durStr = itemType === "rank" ? prompt("Duration in days (leave empty for Lifetime):", "30") : "";
    const durationDays = durStr && Number(durStr) > 0 ? Number(durStr) : null;
    const targetServerId = itemType === "coins" ? null : (prompt("Target server (hive-tech or empty for network):", "hive-tech") || "").trim() || null;
    const message = (prompt("Optional custom message to player:", "") || "").trim() || undefined;
    const res = await adminSendGiftAction({
      targetUserId: userId,
      itemType,
      itemId,
      itemName,
      amount,
      durationDays,
      targetServerId,
      message,
    });
    pushToast(res.ok ? "Gift sent & player notified!" : res.message || "Failed", res.ok ? "success" : "error");
    if (res.ok) void load();
  };

  const roleBadge = dossier ? ROLE_META[dossier.profile.role] : ROLE_META.player;

  return (
    <main className="mx-auto w-full max-w-6xl px-3 py-6 sm:px-6 sm:py-10 space-y-6">
      <div className="flex items-center justify-between gap-3">
        <Link
          href="/admin"
          className="inline-flex items-center gap-2 rounded-lg border border-white/10 bg-[#18181B] px-3 py-2 text-xs font-semibold text-zinc-200 hover:border-[#FFB800]/60 hover:text-[#FFB800]"
        >
          <ArrowLeft className="h-4 w-4" />
          {locale === "ka" ? "ადმინ პანელზე დაბრუნება" : locale === "ru" ? "Назад в админ-панель" : "Back to Admin Dashboard"}
        </Link>
      </div>

      {loading ? (
        <div className="flex justify-center py-24">
          <Loader2 className="h-8 w-8 animate-spin text-[#FFB800]" />
        </div>
      ) : errorMsg || !dossier ? (
        <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-8 text-center text-sm text-rose-200 space-y-3">
          <AlertTriangle className="mx-auto h-7 w-7 text-rose-400" />
          <p>{errorMsg || "Player not found."}</p>
        </div>
      ) : (
        <>
          {/* Profile Header */}
          <div className="rounded-2xl border border-white/10 bg-[#18181B] p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-5">
              <div className="flex items-center gap-4">
                <MinecraftAvatar
                  skinUrl={dossier.profile.skinUrl || "/images/default-skin.png"}
                  size={68}
                  alt={dossier.profile.username}
                  className="h-16 w-16 rounded-2xl border border-white/10"
                />
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="text-2xl font-extrabold text-white">{dossier.profile.username}</h1>
                    <span
                      className="rounded-md px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider"
                      style={{ color: roleBadge.color, backgroundColor: roleBadge.badgeBg }}
                    >
                      {roleBadge.label}
                    </span>
                    <span
                      className="rounded-md px-2 py-0.5 text-[10px] font-bold text-black"
                      style={{ backgroundColor: dossier.profile.rankColor }}
                    >
                      {dossier.profile.rankName}
                    </span>
                  </div>
                  <p className="mt-0.5 text-sm text-zinc-400">{dossier.profile.email}</p>
                  <p className="mt-0.5 font-mono text-[11px] text-zinc-500">UUID: {dossier.profile.playerUuid}</p>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:flex gap-3 text-left sm:text-right">
                <div className="rounded-xl border border-white/10 bg-[#0D0D0F] px-4 py-2.5">
                  <p className="text-[10px] uppercase text-zinc-500">Hive Coins</p>
                  <p className="text-lg font-extrabold text-[#FFB800]">{dossier.profile.hiveCoins.toLocaleString()} HC</p>
                </div>
                <div className="rounded-xl border border-white/10 bg-[#0D0D0F] px-4 py-2.5">
                  <p className="text-[10px] uppercase text-zinc-500">Status</p>
                  <p className={`text-sm font-bold capitalize ${
                    dossier.profile.accountStatus === "active" ? "text-emerald-400" : "text-rose-400"
                  }`}>
                    {dossier.profile.accountStatus}
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap gap-4 border-t border-white/10 pt-4 text-xs text-zinc-400">
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5 text-zinc-500" />
                Registered: {new Date(dossier.profile.createdAt).toLocaleString()}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5 text-zinc-500" />
                Last Login: {dossier.profile.lastLoginAt ? new Date(dossier.profile.lastLoginAt).toLocaleString() : "—"}
              </span>
              <span>Purchases: <strong className="text-white">{dossier.purchases.length}</strong></span>
              <span>Punishments: <strong className="text-white">{dossier.punishments.length}</strong></span>
              <span>Active Punishments: <strong className="text-rose-400">{dossier.punishments.filter((p) => p.isActive).length}</strong></span>
            </div>
          </div>

          {/* Admin Quick Actions */}
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="rounded-2xl border border-white/10 bg-[#18181B] p-5 space-y-3">
              <h2 className="text-sm font-bold text-white flex items-center gap-2">
                <Crown className="h-4 w-4 text-[#FFB800]" />
                Account & Cosmetic Actions
              </h2>
              <div className="flex flex-wrap gap-2">
                {can("store.manage") && (
                  <button
                    onClick={handleQuickGift}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#FFB800] px-3 py-2 text-xs font-bold text-black hover:brightness-110 cursor-pointer"
                  >
                    <Gift className="h-3.5 w-3.5" /> Gift HC
                  </button>
                )}
                {can("punishments.manage") && (
                  <>
                    <button
                      onClick={() => handleReset("skin")}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#0D0D0F] px-3 py-2 text-xs text-zinc-200 hover:border-white/30 cursor-pointer"
                    >
                      <RotateCcw className="h-3.5 w-3.5" /> Reset Skin
                    </button>
                    <button
                      onClick={() => handleReset("cape")}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#0D0D0F] px-3 py-2 text-xs text-zinc-200 hover:border-white/30 cursor-pointer"
                    >
                      <RotateCcw className="h-3.5 w-3.5" /> Reset Cape
                    </button>
                    <button
                      onClick={handleSuspend}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-400 hover:bg-rose-500/20 cursor-pointer"
                    >
                      {dossier.profile.accountStatus === "suspended" ? (
                        <><CheckCircle className="h-3.5 w-3.5" /> Reactivate Account</>
                      ) : (
                        <><Ban className="h-3.5 w-3.5" /> Suspend Account</>
                      )}
                    </button>
                  </>
                )}
              </div>

              {can("ranks.manage") && ranks.length > 0 && (
                <div className="pt-2 border-t border-white/10 flex flex-wrap items-center gap-2">
                  <label className="text-xs text-zinc-400">Assign Rank:</label>
                  <select
                    defaultValue={dossier.profile.rankId}
                    onChange={(e) => handleRankChange(e.target.value)}
                    className="rounded-lg border border-white/10 bg-[#0D0D0F] px-3 py-1.5 text-xs text-white"
                  >
                    {ranks.map((r) => (
                      <option key={r.id} value={r.id}>{r.name}</option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {can("coins.manage") && (
              <form onSubmit={handleAdjustCoins} className="rounded-2xl border border-white/10 bg-[#18181B] p-5 space-y-3">
                <h2 className="text-sm font-bold text-white flex items-center gap-2">
                  <Coins className="h-4 w-4 text-[#FFB800]" />
                  Adjust Hive Coins (+/-)
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    required
                    type="number"
                    value={coinDelta}
                    onChange={(e) => setCoinDelta(e.target.value)}
                    placeholder="+500 or -200"
                    className="rounded-lg border border-white/10 bg-[#0D0D0F] px-3 py-2 text-xs text-white"
                  />
                  <input
                    required
                    value={coinReason}
                    onChange={(e) => setCoinReason(e.target.value)}
                    placeholder="Reason for adjustment..."
                    className="sm:col-span-2 rounded-lg border border-white/10 bg-[#0D0D0F] px-3 py-2 text-xs text-white"
                  />
                </div>
                <button
                  type="submit"
                  className="rounded-lg bg-[#FFB800] px-4 py-2 text-xs font-bold text-black hover:brightness-110 cursor-pointer"
                >
                  Apply Balance Change
                </button>
              </form>
            )}
          </div>


          {/* IP Information (Admin & Founder ONLY — audited) */}
          {dossier.ipInfo && (
            <div className="rounded-2xl border border-amber-500/20 bg-[#18181B] p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-[#FFB800]">IP & Security Information (Admin/Founder Only)</h2>
                <span className="text-[10px] uppercase tracking-wider text-zinc-500">Access Logged</span>
              </div>
              <div className="grid gap-3 sm:grid-cols-2 text-xs">
                <div className="rounded-xl border border-white/10 bg-[#0D0D0F] p-3">
                  <p className="text-zinc-500">Registration IP</p>
                  <p className="mt-0.5 font-mono text-sm font-semibold text-white">{dossier.ipInfo.registrationIp || "—"}</p>
                </div>
                <div className="rounded-xl border border-white/10 bg-[#0D0D0F] p-3">
                  <p className="text-zinc-500">Last Login IP</p>
                  <p className="mt-0.5 font-mono text-sm font-semibold text-white">{dossier.ipInfo.lastLoginIp || "—"}</p>
                </div>
              </div>
              {dossier.ipInfo.recentLogins.length > 0 && (
                <div className="overflow-x-auto rounded-xl border border-white/10 bg-[#0D0D0F]">
                  <table className="w-full text-left text-[11px]">
                    <thead className="border-b border-white/10 text-zinc-500">
                      <tr>
                        <th className="px-3 py-2">IP Address</th>
                        <th className="px-3 py-2">Source</th>
                        <th className="px-3 py-2">Status</th>
                        <th className="px-3 py-2">Date</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5 text-zinc-300">
                      {dossier.ipInfo.recentLogins.map((l) => (
                        <tr key={l.id}>
                          <td className="px-3 py-1.5 font-mono">{l.ipAddress || "—"}</td>
                          <td className="px-3 py-1.5 capitalize">{l.source}</td>
                          <td className="px-3 py-1.5">{l.success ? "Success" : "Failed"}</td>
                          <td className="px-3 py-1.5 text-zinc-500">{new Date(l.createdAt).toLocaleString()}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* History & Punishment Management Tabs */}
          <div className="rounded-2xl border border-white/10 bg-[#18181B] p-5 space-y-4">
            <div className="flex flex-wrap gap-2 border-b border-white/10 pb-3">
              {(["punishments", "purchases", "deliveries", "gifts", "audit"] as DetailTab[]).map((k) => (
                <button
                  key={k}
                  onClick={() => setTab(k)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize cursor-pointer ${
                    tab === k ? "bg-[#FFB800] text-black" : "bg-[#0D0D0F] text-zinc-300 hover:text-white"
                  }`}
                >
                  {k}
                </button>
              ))}
            </div>

            {tab === "punishments" && (
              <div className="space-y-5">
                {can("punishments.manage") && (
                  <form
                    onSubmit={handleIssuePunishment}
                    className="rounded-xl border border-white/10 bg-[#0D0D0F] p-4 space-y-3"
                  >
                    <h3 className="text-xs font-bold uppercase tracking-wider text-[#FFB800] flex items-center gap-1.5">
                      <Gavel className="h-4 w-4" /> Issue Punishment to {dossier.profile.username}
                    </h3>
                    <div className="grid gap-2 sm:grid-cols-4">
                      <select
                        value={punishType}
                        onChange={(e) => setPunishType(e.target.value as typeof punishType)}
                        className="rounded-lg border border-white/10 bg-[#18181B] px-3 py-2 text-xs text-white"
                      >
                        <option value="warn">Warning</option>
                        <option value="mute">Mute</option>
                        <option value="kick">Kick</option>
                        <option value="temp_ban">Temp Ban</option>
                        <option value="ban">Permanent Ban</option>
                        <option value="suspension">Suspension</option>
                      </select>
                      {(punishType === "temp_ban" || punishType === "mute") && (
                        <input
                          type="number"
                          min={1}
                          value={punishHours}
                          onChange={(e) => setPunishHours(e.target.value)}
                          placeholder="Hours"
                          className="rounded-lg border border-white/10 bg-[#18181B] px-3 py-2 text-xs text-white"
                        />
                      )}
                      <input
                        required
                        minLength={2}
                        value={punishReason}
                        onChange={(e) => setPunishReason(e.target.value)}
                        placeholder="Reason..."
                        className={`rounded-lg border border-white/10 bg-[#18181B] px-3 py-2 text-xs text-white ${
                          punishType === "temp_ban" || punishType === "mute" ? "sm:col-span-2" : "sm:col-span-3"
                        }`}
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={submittingPunish}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-rose-500 px-4 py-2 text-xs font-bold text-white hover:brightness-110 disabled:opacity-50 cursor-pointer"
                    >
                      {submittingPunish && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                      Issue Punishment
                    </button>
                  </form>
                )}

                {dossier.punishments.length === 0 ? (
                  <p className="py-6 text-center text-xs text-zinc-500">Clean record — no punishments issued.</p>
                ) : (
                  <div className="space-y-2">
                    {dossier.punishments.map((p) => (
                      <div
                        key={p.id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#0D0D0F] p-3.5 text-xs"
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <ShieldAlert className={`h-4 w-4 ${p.isActive ? "text-rose-400" : "text-zinc-500"}`} />
                            <span className="font-bold uppercase text-white">{p.type.replace("_", " ")}</span>
                            <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              p.isActive ? "bg-rose-500/20 text-rose-400" : "bg-white/10 text-zinc-400"
                            }`}>
                              {p.isActive ? "Active" : "Ended / Revoked"}
                            </span>
                          </div>
                          <p className="text-zinc-300">{p.reason}</p>
                          <p className="text-[11px] text-zinc-500">
                            By {p.issuedBy} • {new Date(p.createdAt).toLocaleString()}
                            {p.expiresAt ? ` • Expires ${new Date(p.expiresAt).toLocaleString()}` : ""}
                          </p>
                          {p.revokedBy && (
                            <p className="text-[11px] text-emerald-400">
                              Revoked by {p.revokedBy}
                              {p.revokedAt ? ` on ${new Date(p.revokedAt).toLocaleString()}` : ""}
                              {p.revokeReason ? ` — Reason: ${p.revokeReason}` : ""}
                            </p>
                          )}
                        </div>
                        {p.isActive && can("punishments.manage") && (
                          <button
                            onClick={() => handleRevoke(p.id)}
                            className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-400 hover:bg-emerald-500/20 cursor-pointer"
                          >
                            Revoke
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {tab === "purchases" && (
              <div className="space-y-2 text-xs">
                {dossier.purchases.length === 0 ? (
                  <p className="py-6 text-center text-zinc-500">No purchases found.</p>
                ) : (
                  dossier.purchases.map((p) => (
                    <div key={p.id} className="flex justify-between rounded-lg bg-[#0D0D0F] p-3">
                      <span className="font-semibold text-white">{p.itemName}</span>
                      <span className="text-[#FFB800]">{p.priceHC} HC • {new Date(p.createdAt).toLocaleDateString()}</span>
                    </div>
                  ))
                )}
              </div>
            )}

            {tab === "deliveries" && (
              <div className="space-y-2 text-xs">
                {dossier.deliveries.length === 0 ? (
                  <p className="py-6 text-center text-zinc-500">No deliveries found.</p>
                ) : (
                  dossier.deliveries.map((d) => (
                    <div key={d.id} className="flex justify-between rounded-lg bg-[#0D0D0F] p-3">
                      <span className="text-white">{d.itemName}</span>
                      <span className="uppercase text-[#FFB800]">{d.status}</span>
                    </div>
                  ))
                )}
              </div>
            )}

            {tab === "gifts" && (
              <div className="space-y-2 text-xs">
                {dossier.gifts.length === 0 ? (
                  <p className="py-6 text-center text-zinc-500">No gifts found.</p>
                ) : (
                  dossier.gifts.map((g) => (
                    <div key={g.id} className="flex justify-between rounded-lg bg-[#0D0D0F] p-3">
                      <span className="text-white">{g.itemName} ({g.itemType})</span>
                      <span className="text-zinc-400">From {g.senderName} • {new Date(g.createdAt).toLocaleDateString()}</span>
                    </div>
                  ))
                )}
              </div>
            )}
              </div>
            )}

            {tab === "audit" && (
              <div className="space-y-2 text-xs">
                {dossier.auditLogs.length === 0 ? (
                  <p className="py-6 text-center text-zinc-500">No audit logs recorded.</p>
                ) : (
                  dossier.auditLogs.map((a) => (
                    <div key={a.id} className="flex justify-between rounded-lg bg-[#0D0D0F] p-3">
                      <span className="text-white">{a.action} — by {a.actor}</span>
                      <span className="text-zinc-500">{new Date(a.createdAt).toLocaleString()}</span>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        </>
      )}
    </main>
  );
}
