"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import {
  ShieldAlert,
  LayoutDashboard,
  Users,
  KeyRound,
  Gavel,
  LifeBuoy,
  Server,
  ShoppingBag,
  Newspaper,
  ScrollText,
  Search,
  RefreshCw,
  Loader2,
  Trash2,
  Plus,
  Check,
  X,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import { BrandLoader } from "@/components/PageLoader";
import {
  hasPermission,
  ROLE_HIERARCHY,
  ROLE_META,
  type AdminPermission,
  type StaffRole,
} from "@/lib/auth/roles";
import {
  adjustPlayerCoinsAction,
  createNewsAction,
  deleteNewsAction,
  getAdminOverviewAction,
  issuePunishmentAction,
  listAdminNewsAction,
  listAdminProductsAction,
  listAdminServersAction,
  listAuditLogsAction,
  listAvailableRanksAction,
  listPlayersAction,
  listPunishmentsAction,
  listSupportTicketsAction,
  revokePunishmentAction,
  toggleProductActiveAction,
  updatePlayerRankAction,
  updatePlayerRoleAction,
  updateServerAction,
  updateSupportTicketAction,
  upsertProductAction,
  type AdminPlayerRow,
} from "@/actions/admin";
import { PackageCheck, Bell, Bug } from "lucide-react";
import DeliveriesPanel from "@/components/admin/DeliveriesPanel";
import AdminNotificationsPanel from "@/components/admin/AdminNotificationsPanel";
import AdminBugReportsPanel from "@/components/admin/AdminBugReportsPanel";
import PlayerDossierModal from "@/components/admin/PlayerDossierModal";

type AdminTab =
  | "overview"
  | "players"
  | "roles"
  | "punishments"
  | "support"
  | "servers"
  | "store"
  | "news"
  | "deliveries"
  | "notifications"
  | "bugs"
  | "audit";

export default function AdminDashboardPage() {
  const { user, authLoading, t, pushToast } = useApp();
  const [tab, setTab] = useState<AdminTab>("overview");
  const [dossierUserId, setDossierUserId] = useState<string | null>(null);
  const [loadingData, setLoadingData] = useState(false);

  const [overview, setOverview] = useState<{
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
  } | null>(null);

  const [players, setPlayers] = useState<AdminPlayerRow[]>([]);
  const [playerSearch, setPlayerSearch] = useState("");
  const [playerRoleFilter, setPlayerRoleFilter] = useState("all");
  const [ranks, setRanks] = useState<Array<{ id: string; name: string; color: string }>>([]);
  const [coinDraft, setCoinDraft] = useState<{ userId: string; amount: string; reason: string } | null>(null);

  const [punishments, setPunishments] = useState<
    Array<{
      id: string;
      username: string;
      type: string;
      reason: string;
      issuedBy: string;
      isActive: boolean;
      expiresAt: string | null;
      createdAt: string;
    }>
  >([]);
  const [punishForm, setPunishForm] = useState({
    usernameOrId: "",
    type: "warn" as "warn" | "mute" | "kick" | "temp_ban" | "ban" | "suspension",
    reason: "",
    durationHours: "24",
  });

  const [tickets, setTickets] = useState<
    Array<{
      id: string;
      username: string;
      subject: string;
      message: string;
      status: string;
      staffResponse: string | null;
      createdAt: string;
    }>
  >([]);
  const [ticketReplies, setTicketReplies] = useState<Record<string, string>>({});

  const [servers, setServers] = useState<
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
  >([]);

  const [products, setProducts] = useState<
    Array<{
      id: string;
      category: string;
      nameKa: string;
      nameEn: string;
      nameRu: string;
      priceHc: number;
      priceGel: number;
      isActive: boolean;
      color: string;
    }>
  >([]);
  const [newProduct, setNewProduct] = useState({
    id: "",
    category: "cosmetics" as "ranks" | "coins" | "keys" | "cosmetics" | "services",
    nameKa: "",
    priceHc: "100",
    priceGel: "1",
    color: "#FFB800",
  });

  const [news, setNews] = useState<
    Array<{
      id: string;
      slug: string;
      category: string;
      titleKa: string;
      authorName: string;
      publishedAt: string;
    }>
  >([]);
  const [newArticle, setNewArticle] = useState({
    slug: "",
    category: "announcements" as "updates" | "announcements" | "events" | "maintenance",
    titleKa: "",
    excerptKa: "",
    contentKa: "",
  });

  const [auditLogs, setAuditLogs] = useState<
    Array<{
      id: string;
      actor: string;
      action: string;
      targetType: string | null;
      targetId: string | null;
      details: Record<string, unknown>;
      createdAt: string;
    }>
  >([]);

  const role: StaffRole = user?.role || "player";
  const can = (perm: AdminPermission) => hasPermission(role, perm);

  const loadTab = useCallback(
    async (activeTab: AdminTab) => {
      if (!user || role === "player") return;
      setLoadingData(true);
      try {
        if (activeTab === "overview") {
          const res = await getAdminOverviewAction();
          if (res.ok && res.data) setOverview(res.data);
          else if (res.message) pushToast(res.message, "error");
        } else if (activeTab === "players" || activeTab === "roles") {
          const [pRes, rRes] = await Promise.all([
            listPlayersAction({ search: playerSearch, roleFilter: playerRoleFilter }),
            listAvailableRanksAction(),
          ]);
          if (pRes.ok && pRes.data) setPlayers(pRes.data);
          if (rRes.ok && rRes.data) setRanks(rRes.data);
        } else if (activeTab === "punishments" && can("punishments.manage")) {
          const res = await listPunishmentsAction();
          if (res.ok && res.data) setPunishments(res.data);
        } else if (activeTab === "support" && can("support.manage")) {
          const res = await listSupportTicketsAction();
          if (res.ok && res.data) setTickets(res.data);
        } else if (activeTab === "servers" && can("servers.manage")) {
          const res = await listAdminServersAction();
          if (res.ok && res.data) setServers(res.data);
        } else if (activeTab === "store" && can("store.manage")) {
          const res = await listAdminProductsAction();
          if (res.ok && res.data) setProducts(res.data);
        } else if (activeTab === "news" && can("news.manage")) {
          const res = await listAdminNewsAction();
          if (res.ok && res.data) setNews(res.data);
        } else if (activeTab === "audit" && can("audit.view")) {
          const res = await listAuditLogsAction();
          if (res.ok && res.data) setAuditLogs(res.data);
        }
      } finally {
        setLoadingData(false);
      }
    },
    [user, role, playerSearch, playerRoleFilter]
  );

  useEffect(() => {
    if (!authLoading && user && role !== "player") {
      void loadTab(tab);
    }
  }, [authLoading, user, role, tab, loadTab]);

  if (authLoading) return <BrandLoader />;

  if (!user || role === "player") {
    return (
      <main className="mx-auto flex min-h-[70vh] max-w-2xl flex-col items-center justify-center px-4 text-center">
        <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl border border-red-500/30 bg-red-500/10 text-red-400">
          <ShieldAlert className="h-8 w-8" />
        </div>
        <h1 className="text-2xl font-extrabold text-white">{t.admin.accessDenied}</h1>
        <p className="mt-2 text-sm text-zinc-400">{t.admin.accessDeniedHint}</p>
        <Link
          href="/"
          className="mt-6 rounded-xl bg-gradient-to-r from-[#FFB800] to-[#FF8A00] px-5 py-2.5 text-sm font-bold text-black"
        >
          {t.admin.backHome}
        </Link>
        <PlayerDossierModal userId={dossierUserId} onClose={() => setDossierUserId(null)} />
    </main>
    );
  }

  const allNavItems: Array<{ key: AdminTab; label: string; icon: typeof LayoutDashboard; perm: AdminPermission }> = [
    { key: "overview", label: t.admin.tabs.overview, icon: LayoutDashboard, perm: "dashboard.access" },
    { key: "players", label: t.admin.tabs.players, icon: Users, perm: "players.view" },
    { key: "roles", label: t.admin.tabs.roles, icon: KeyRound, perm: "dashboard.access" },
    { key: "punishments", label: t.admin.tabs.punishments, icon: Gavel, perm: "punishments.manage" },
    { key: "support", label: t.admin.tabs.support, icon: LifeBuoy, perm: "support.manage" },
    { key: "servers", label: t.admin.tabs.servers, icon: Server, perm: "servers.manage" },
    { key: "store", label: t.admin.tabs.store, icon: ShoppingBag, perm: "store.manage" },
    { key: "deliveries", label: "Deliveries", icon: PackageCheck, perm: "store.manage" },
    { key: "notifications", label: "Notifications", icon: Bell, perm: "news.manage" },
    { key: "bugs", label: "Bug Reports", icon: Bug, perm: "support.manage" },
    { key: "news", label: t.admin.tabs.news, icon: Newspaper, perm: "news.manage" },
    { key: "audit", label: t.admin.tabs.audit, icon: ScrollText, perm: "audit.view" },
  ];
  const navItems = allNavItems.filter((item) => can(item.perm));

  const roleBadge = ROLE_META[role];

  return (
    <main className="mx-auto w-full max-w-7xl px-3 py-6 sm:px-6 sm:py-10 overflow-x-hidden">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white">{t.admin.title}</h1>
            <span
              className="rounded-lg px-2.5 py-0.5 text-xs font-bold uppercase tracking-wider"
              style={{ color: roleBadge.color, backgroundColor: roleBadge.badgeBg }}
            >
              {roleBadge.label}
            </span>
          </div>
          <p className="mt-1 text-sm text-zinc-400">{t.admin.subtitle}</p>
        </div>

        <button
          onClick={() => void loadTab(tab)}
          disabled={loadingData}
          className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-[#18181B] px-3.5 py-2 text-xs font-semibold text-zinc-200 hover:border-[#FFB800]/50 cursor-pointer"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loadingData ? "animate-spin text-[#FFB800]" : ""}`} />
          Refresh
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-12">
        {/* Sidebar Navigation */}
        <aside className="min-w-0 lg:col-span-3">
          <div className="flex gap-1.5 overflow-x-auto rounded-2xl border border-white/10 bg-[#18181B] p-2 lg:flex-col lg:space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = tab === item.key;
              return (
                <button
                  key={item.key}
                  onClick={() => setTab(item.key)}
                  className={`flex shrink-0 items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                    active
                      ? "bg-[#FFB800]/15 text-[#FFB800]"
                      : "text-zinc-300 hover:bg-white/5 hover:text-white"
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="whitespace-nowrap">{item.label}</span>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Main Content */}
        <section className="min-w-0 lg:col-span-9">
          <div className="rounded-2xl border border-white/10 bg-[#18181B] p-4 sm:p-6">
            {loadingData && tab === "overview" && !overview ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="h-6 w-6 animate-spin text-[#FFB800]" />
              </div>
            ) : null}

            {/* OVERVIEW */}
            {tab === "overview" && overview && (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {[
                  { label: t.admin.kpi.players, value: overview.totalPlayers, color: "text-white" },
                  { label: t.admin.kpi.activeBans, value: overview.activeBans, color: "text-red-400" },
                  { label: t.admin.kpi.openTickets, value: overview.openTickets, color: "text-sky-400" },
                  { label: t.admin.kpi.activeSessions, value: overview.activeSessions, color: "text-[#FFB800]" },
                  {
                    label: t.admin.kpi.onlineServers,
                    value: `${overview.onlineServers}/${overview.totalServers}`,
                    color: "text-[#22C55E]",
                  },
                  { label: t.admin.kpi.logins24h, value: overview.recentLogins24h, color: "text-[#FF8A00]" },
                ].map((card) => (
                  <div key={card.label} className="rounded-xl border border-white/10 bg-[#0D0D0F] p-4">
                    <div className="text-xs text-zinc-400">{card.label}</div>
                    <div className={`mt-1 text-2xl font-extrabold ${card.color}`}>{card.value}</div>
                  </div>
                ))}
              </div>
            )}

            {/* PLAYERS */}
            {tab === "players" && (
              <div className="space-y-4">
                <div className="flex flex-wrap gap-2">
                  <div className="relative min-w-[200px] flex-1">
                    <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                    <input
                      type="text"
                      value={playerSearch}
                      onChange={(e) => setPlayerSearch(e.target.value)}
                      placeholder={t.admin.players.search}
                      className="w-full rounded-xl border border-white/10 bg-[#0D0D0F] py-2 pl-9 pr-3 text-sm text-white outline-none focus:border-[#FFB800]"
                    />
                  </div>
                  <select
                    value={playerRoleFilter}
                    onChange={(e) => setPlayerRoleFilter(e.target.value)}
                    className="rounded-xl border border-white/10 bg-[#0D0D0F] px-3 py-2 text-xs font-semibold text-white outline-none"
                  >
                    <option value="all">{t.admin.players.allRoles}</option>
                    {ROLE_HIERARCHY.map((r) => (
                      <option key={r} value={r}>
                        {ROLE_META[r].label}
                      </option>
                    ))}
                  </select>
                </div>

                {players.length === 0 ? (
                  <p className="py-8 text-center text-sm text-zinc-500">{t.admin.players.empty}</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[680px] text-left text-xs">
                      <thead className="border-b border-white/10 text-zinc-400">
                        <tr>
                          <th className="py-2 pr-3">Player</th>
                          <th className="py-2 pr-3">{t.admin.players.role}</th>
                          <th className="py-2 pr-3">{t.admin.players.rank}</th>
                          <th className="py-2 pr-3">{t.admin.players.coins}</th>
                          <th className="py-2">{t.admin.players.status}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/5">
                        {players.map((p) => (
                          <tr key={p.id}>
                            <td className="py-3 pr-3">
                              <button type="button" onClick={() => setDossierUserId(p.id)} className="font-bold text-white hover:text-[#FFB800] hover:underline text-left cursor-pointer">{p.username}</button>
                              <div className="text-[11px] text-zinc-500">{p.email}</div>
                            </td>
                            <td className="py-3 pr-3">
                              {can("roles.manage") ? (
                                <select
                                  value={p.role}
                                  onChange={async (e) => {
                                    const res = await updatePlayerRoleAction({
                                      targetUserId: p.id,
                                      newRole: e.target.value as StaffRole,
                                    });
                                    if (res.ok) {
                                      pushToast("Role updated", "success");
                                      void loadTab("players");
                                    } else {
                                      pushToast(res.message || "Error", "error");
                                    }
                                  }}
                                  className="rounded-lg border border-white/10 bg-[#0D0D0F] px-2 py-1 text-xs font-semibold text-white"
                                >
                                  {ROLE_HIERARCHY.map((r) => (
                                    <option key={r} value={r}>
                                      {ROLE_META[r].label}
                                    </option>
                                  ))}
                                </select>
                              ) : (
                                <span
                                  className="rounded px-2 py-0.5 font-bold uppercase"
                                  style={{
                                    color: ROLE_META[p.role].color,
                                    backgroundColor: ROLE_META[p.role].badgeBg,
                                  }}
                                >
                                  {ROLE_META[p.role].label}
                                </span>
                              )}
                            </td>
                            <td className="py-3 pr-3">
                              {can("ranks.manage") ? (
                                <select
                                  value={p.rankId}
                                  onChange={async (e) => {
                                    const res = await updatePlayerRankAction({
                                      targetUserId: p.id,
                                      rankId: e.target.value,
                                    });
                                    if (res.ok) {
                                      pushToast("Rank updated", "success");
                                      void loadTab("players");
                                    } else {
                                      pushToast(res.message || "Error", "error");
                                    }
                                  }}
                                  className="rounded-lg border border-white/10 bg-[#0D0D0F] px-2 py-1 text-xs font-semibold text-white"
                                >
                                  {ranks.map((rk) => (
                                    <option key={rk.id} value={rk.id}>
                                      {rk.name}
                                    </option>
                                  ))}
                                </select>
                              ) : (
                                <span style={{ color: p.rankColor }} className="font-bold">
                                  {p.rankName}
                                </span>
                              )}
                            </td>
                            <td className="py-3 pr-3">
                              <div className="flex items-center gap-2">
                                <span className="font-bold text-[#FFB800]">{p.hiveCoins.toLocaleString()} HC</span>
                                {can("coins.manage") && (
                                  <button
                                    onClick={() => setCoinDraft({ userId: p.id, amount: "100", reason: "" })}
                                    className="rounded border border-[#FFB800]/30 bg-[#FFB800]/10 px-1.5 py-0.5 text-[10px] font-bold text-[#FFB800] cursor-pointer"
                                  >
                                    ±
                                  </button>
                                )}
                              </div>
                            </td>
                            <td className="py-3">
                              <span
                                className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                                  p.accountStatus === "active"
                                    ? "bg-[#22C55E]/15 text-[#22C55E]"
                                    : "bg-red-500/15 text-red-400"
                                }`}
                              >
                                {p.accountStatus}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {coinDraft && (
                  <div className="rounded-xl border border-[#FFB800]/30 bg-[#0D0D0F] p-4 flex flex-wrap items-center gap-2">
                    <input
                      type="number"
                      value={coinDraft.amount}
                      onChange={(e) => setCoinDraft({ ...coinDraft, amount: e.target.value })}
                      className="w-28 rounded-lg border border-white/10 bg-[#18181B] px-2.5 py-1.5 text-xs text-white"
                      placeholder="+/- HC"
                    />
                    <input
                      type="text"
                      value={coinDraft.reason}
                      onChange={(e) => setCoinDraft({ ...coinDraft, reason: e.target.value })}
                      className="min-w-[180px] flex-1 rounded-lg border border-white/10 bg-[#18181B] px-2.5 py-1.5 text-xs text-white"
                      placeholder={t.admin.players.reason}
                    />
                    <button
                      onClick={async () => {
                        const res = await adjustPlayerCoinsAction({
                          targetUserId: coinDraft.userId,
                          deltaHc: Number(coinDraft.amount),
                          reason: coinDraft.reason || "Admin adjustment",
                        });
                        if (res.ok) {
                          pushToast("Hive Coins updated", "success");
                          setCoinDraft(null);
                          void loadTab("players");
                        } else {
                          pushToast(res.message || "Error", "error");
                        }
                      }}
                      className="rounded-lg bg-[#FFB800] px-3 py-1.5 text-xs font-bold text-black cursor-pointer"
                    >
                      {t.admin.players.save}
                    </button>
                    <button
                      onClick={() => setCoinDraft(null)}
                      className="rounded-lg border border-white/10 px-2 py-1.5 text-xs text-zinc-400 cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* ROLES & PERMISSIONS MATRIX */}
            {tab === "roles" && (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[600px] text-left text-xs">
                  <thead className="border-b border-white/10 text-zinc-400">
                    <tr>
                      <th className="py-2 pr-3">Permission</th>
                      {ROLE_HIERARCHY.map((r) => (
                        <th key={r} className="py-2 px-2 text-center" style={{ color: ROLE_META[r].color }}>
                          {ROLE_META[r].label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {(
                      [
                        "players.view",
                        "support.manage",
                        "punishments.manage",
                        "ranks.manage",
                        "coins.manage",
                        "servers.manage",
                        "store.manage",
                        "news.manage",
                        "audit.view",
                        "roles.manage",
                      ] as AdminPermission[]
                    ).map((perm) => (
                      <tr key={perm}>
                        <td className="py-2.5 pr-3 font-mono text-zinc-200">{perm}</td>
                        {ROLE_HIERARCHY.map((r) => (
                          <td key={r} className="py-2.5 px-2 text-center">
                            {hasPermission(r, perm) ? (
                              <Check className="mx-auto h-4 w-4 text-[#22C55E]" />
                            ) : (
                              <span className="text-zinc-700">—</span>
                            )}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* PUNISHMENTS */}
            {tab === "punishments" && (
              <div className="space-y-5">
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-4 rounded-xl border border-white/10 bg-[#0D0D0F] p-4">
                  <input
                    type="text"
                    placeholder={t.admin.punishments.target}
                    value={punishForm.usernameOrId}
                    onChange={(e) => setPunishForm({ ...punishForm, usernameOrId: e.target.value })}
                    className="rounded-lg border border-white/10 bg-[#18181B] px-3 py-2 text-xs text-white"
                  />
                  <select
                    value={punishForm.type}
                    onChange={(e) =>
                      setPunishForm({
                        ...punishForm,
                        type: e.target.value as typeof punishForm.type,
                      })
                    }
                    className="rounded-lg border border-white/10 bg-[#18181B] px-3 py-2 text-xs text-white"
                  >
                    <option value="warn">Warn</option>
                    <option value="mute">Mute</option>
                    <option value="kick">Kick</option>
                    <option value="temp_ban">Temp Ban</option>
                    <option value="ban">Permanent Ban</option>
                    <option value="suspension">Suspension</option>
                  </select>
                  <input
                    type="number"
                    placeholder={t.admin.punishments.hours}
                    value={punishForm.durationHours}
                    onChange={(e) => setPunishForm({ ...punishForm, durationHours: e.target.value })}
                    className="rounded-lg border border-white/10 bg-[#18181B] px-3 py-2 text-xs text-white"
                  />
                  <button
                    onClick={async () => {
                      const res = await issuePunishmentAction({
                        usernameOrId: punishForm.usernameOrId,
                        type: punishForm.type,
                        reason: punishForm.reason,
                        durationHours: Number(punishForm.durationHours) || undefined,
                      });
                      if (res.ok) {
                        pushToast("Punishment issued", "success");
                        setPunishForm({ ...punishForm, usernameOrId: "", reason: "" });
                        void loadTab("punishments");
                      } else {
                        pushToast(res.message || "Error", "error");
                      }
                    }}
                    className="rounded-lg bg-red-500 px-3 py-2 text-xs font-bold text-white hover:brightness-110 cursor-pointer"
                  >
                    {t.admin.punishments.issue}
                  </button>
                  <input
                    type="text"
                    placeholder={t.admin.punishments.reason}
                    value={punishForm.reason}
                    onChange={(e) => setPunishForm({ ...punishForm, reason: e.target.value })}
                    className="sm:col-span-4 rounded-lg border border-white/10 bg-[#18181B] px-3 py-2 text-xs text-white"
                  />
                </div>

                <div className="space-y-2">
                  {punishments.map((p) => (
                    <div
                      key={p.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#0D0D0F] p-3 text-xs"
                    >
                      <div>
                        <span className="font-bold text-white">{p.username}</span>{" "}
                        <span className="rounded bg-red-500/15 px-1.5 py-0.5 text-[10px] font-bold uppercase text-red-400">
                          {p.type}
                        </span>
                        <div className="mt-1 text-zinc-400">
                          {p.reason} • <span className="text-zinc-500">by {p.issuedBy}</span>
                        </div>
                      </div>
                      {p.isActive && (
                        <button
                          onClick={async () => {
                            const res = await revokePunishmentAction(p.id);
                            if (res.ok) {
                              pushToast("Revoked", "success");
                              void loadTab("punishments");
                            }
                          }}
                          className="rounded-lg border border-[#22C55E]/30 bg-[#22C55E]/10 px-3 py-1 font-bold text-[#22C55E] cursor-pointer"
                        >
                          {t.admin.punishments.revoke}
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* SUPPORT TICKETS */}
            {tab === "support" && (
              <div className="space-y-3">
                {tickets.length === 0 ? (
                  <p className="py-8 text-center text-sm text-zinc-500">{t.admin.support.empty}</p>
                ) : (
                  tickets.map((tk) => (
                    <div key={tk.id} className="rounded-xl border border-white/10 bg-[#0D0D0F] p-4 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="font-bold text-white text-sm">
                          {tk.subject} <span className="text-xs font-normal text-zinc-400">— {tk.username}</span>
                        </div>
                        <span className="rounded bg-sky-500/15 px-2 py-0.5 text-[10px] font-bold uppercase text-sky-400">
                          {tk.status}
                        </span>
                      </div>
                      <p className="text-xs text-zinc-300">{tk.message}</p>
                      <div className="flex flex-wrap gap-2 pt-2">
                        <input
                          type="text"
                          value={ticketReplies[tk.id] ?? tk.staffResponse ?? ""}
                          onChange={(e) => setTicketReplies({ ...ticketReplies, [tk.id]: e.target.value })}
                          placeholder={t.admin.support.reply}
                          className="min-w-[200px] flex-1 rounded-lg border border-white/10 bg-[#18181B] px-3 py-1.5 text-xs text-white"
                        />
                        <button
                          onClick={async () => {
                            const res = await updateSupportTicketAction({
                              ticketId: tk.id,
                              status: "resolved",
                              staffResponse: ticketReplies[tk.id] ?? tk.staffResponse ?? "",
                            });
                            if (res.ok) {
                              pushToast("Ticket resolved", "success");
                              void loadTab("support");
                            }
                          }}
                          className="rounded-lg bg-[#22C55E] px-3 py-1.5 text-xs font-bold text-black cursor-pointer"
                        >
                          {t.admin.support.resolved}
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {/* SERVERS */}
            {tab === "servers" && (
              <div className="space-y-3">
                {servers.map((s) => (
                  <div key={s.id} className="rounded-xl border border-white/10 bg-[#0D0D0F] p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="font-bold text-white">{s.name}</div>
                        <div className="text-xs text-zinc-400">
                          {s.modpack} • {s.version} • TPS: {s.tps} • {s.playersOnline}/{s.playersMax}
                        </div>
                      </div>
                      <select
                        value={s.status}
                        onChange={async (e) => {
                          const res = await updateServerAction({
                            id: s.id,
                            status: e.target.value as "online" | "offline" | "maintenance",
                            playersMax: s.playersMax,
                            serverHost: s.serverHost || undefined,
                            manifestUrl: s.manifestUrl || undefined,
                          });
                          if (res.ok) {
                            pushToast("Server updated", "success");
                            void loadTab("servers");
                          }
                        }}
                        className="rounded-lg border border-white/10 bg-[#18181B] px-2.5 py-1.5 text-xs font-bold text-white"
                      >
                        <option value="online">Online</option>
                        <option value="maintenance">Maintenance</option>
                        <option value="offline">Offline</option>
                      </select>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* STORE */}
            {tab === "store" && (
              <div className="space-y-5">
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-6 rounded-xl border border-white/10 bg-[#0D0D0F] p-4">
                  <input
                    placeholder={t.admin.store.id}
                    value={newProduct.id}
                    onChange={(e) => setNewProduct({ ...newProduct, id: e.target.value })}
                    className="rounded-lg border border-white/10 bg-[#18181B] px-3 py-2 text-xs text-white"
                  />
                  <input
                    placeholder={t.admin.store.nameKa}
                    value={newProduct.nameKa}
                    onChange={(e) => setNewProduct({ ...newProduct, nameKa: e.target.value })}
                    className="sm:col-span-2 rounded-lg border border-white/10 bg-[#18181B] px-3 py-2 text-xs text-white"
                  />
                  <select
                    value={newProduct.category}
                    onChange={(e) =>
                      setNewProduct({ ...newProduct, category: e.target.value as typeof newProduct.category })
                    }
                    className="rounded-lg border border-white/10 bg-[#18181B] px-3 py-2 text-xs text-white"
                  >
                    <option value="ranks">Ranks</option>
                    <option value="coins">Coins</option>
                    <option value="keys">Keys</option>
                    <option value="cosmetics">Cosmetics</option>
                    <option value="services">Services</option>
                  </select>
                  <input
                    type="number"
                    placeholder={t.admin.store.priceHc}
                    value={newProduct.priceHc}
                    onChange={(e) => setNewProduct({ ...newProduct, priceHc: e.target.value })}
                    className="rounded-lg border border-white/10 bg-[#18181B] px-3 py-2 text-xs text-white"
                  />
                  <button
                    onClick={async () => {
                      const res = await upsertProductAction({
                        id: newProduct.id,
                        category: newProduct.category,
                        nameKa: newProduct.nameKa,
                        nameEn: newProduct.nameKa,
                        nameRu: newProduct.nameKa,
                        priceHc: Number(newProduct.priceHc),
                        priceGel: Number(newProduct.priceGel),
                        color: newProduct.color,
                      });
                      if (res.ok) {
                        pushToast("Product saved", "success");
                        setNewProduct({ ...newProduct, id: "", nameKa: "" });
                        void loadTab("store");
                      } else {
                        pushToast(res.message || "Error", "error");
                      }
                    }}
                    className="inline-flex items-center justify-center gap-1 rounded-lg bg-[#FFB800] px-3 py-2 text-xs font-bold text-black cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Save
                  </button>
                </div>

                <div className="space-y-2">
                  {products.map((prod) => (
                    <div
                      key={prod.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#0D0D0F] p-3 text-xs"
                    >
                      <div>
                        <div className="font-bold text-white">
                          {prod.nameKa} <span className="font-mono text-zinc-500">({prod.id})</span>
                        </div>
                        <div className="text-zinc-400">
                          {prod.category} • {prod.priceHc} HC • ₾{prod.priceGel}
                        </div>
                      </div>
                      <button
                        onClick={async () => {
                          await toggleProductActiveAction(prod.id, !prod.isActive);
                          void loadTab("store");
                        }}
                        className={`rounded-lg px-3 py-1 font-bold cursor-pointer ${
                          prod.isActive
                            ? "bg-[#22C55E]/15 text-[#22C55E]"
                            : "bg-zinc-700/40 text-zinc-400"
                        }`}
                      >
                        {prod.isActive ? t.admin.store.active : t.admin.store.disabled}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* NEWS */}
            {tab === "news" && (
              <div className="space-y-5">
                <div className="space-y-2 rounded-xl border border-white/10 bg-[#0D0D0F] p-4">
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                    <input
                      placeholder={t.admin.news.slug}
                      value={newArticle.slug}
                      onChange={(e) => setNewArticle({ ...newArticle, slug: e.target.value })}
                      className="rounded-lg border border-white/10 bg-[#18181B] px-3 py-2 text-xs text-white"
                    />
                    <input
                      placeholder={t.admin.news.titleKa}
                      value={newArticle.titleKa}
                      onChange={(e) => setNewArticle({ ...newArticle, titleKa: e.target.value })}
                      className="rounded-lg border border-white/10 bg-[#18181B] px-3 py-2 text-xs text-white"
                    />
                    <select
                      value={newArticle.category}
                      onChange={(e) =>
                        setNewArticle({ ...newArticle, category: e.target.value as typeof newArticle.category })
                      }
                      className="rounded-lg border border-white/10 bg-[#18181B] px-3 py-2 text-xs text-white"
                    >
                      <option value="announcements">Announcements</option>
                      <option value="updates">Updates</option>
                      <option value="events">Events</option>
                      <option value="maintenance">Maintenance</option>
                    </select>
                  </div>
                  <input
                    placeholder={t.admin.news.excerptKa}
                    value={newArticle.excerptKa}
                    onChange={(e) => setNewArticle({ ...newArticle, excerptKa: e.target.value })}
                    className="w-full rounded-lg border border-white/10 bg-[#18181B] px-3 py-2 text-xs text-white"
                  />
                  <textarea
                    rows={3}
                    placeholder={t.admin.news.contentKa}
                    value={newArticle.contentKa}
                    onChange={(e) => setNewArticle({ ...newArticle, contentKa: e.target.value })}
                    className="w-full rounded-lg border border-white/10 bg-[#18181B] px-3 py-2 text-xs text-white"
                  />
                  <button
                    onClick={async () => {
                      const res = await createNewsAction({
                        ...newArticle,
                        titleEn: newArticle.titleKa,
                        titleRu: newArticle.titleKa,
                      });
                      if (res.ok) {
                        pushToast("Article published", "success");
                        setNewArticle({ slug: "", category: "announcements", titleKa: "", excerptKa: "", contentKa: "" });
                        void loadTab("news");
                      } else {
                        pushToast(res.message || "Error", "error");
                      }
                    }}
                    className="rounded-lg bg-[#FFB800] px-4 py-2 text-xs font-bold text-black cursor-pointer"
                  >
                    {t.admin.news.addArticle}
                  </button>
                </div>

                <div className="space-y-2">
                  {news.map((n) => (
                    <div
                      key={n.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#0D0D0F] p-3 text-xs"
                    >
                      <div>
                        <div className="font-bold text-white">{n.titleKa}</div>
                        <div className="text-zinc-400">
                          {n.category} • {n.authorName} • {n.publishedAt.slice(0, 10)}
                        </div>
                      </div>
                      <button
                        onClick={async () => {
                          await deleteNewsAction(n.id);
                          void loadTab("news");
                        }}
                        className="rounded-lg border border-red-500/30 bg-red-500/10 p-1.5 text-red-400 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* AUDIT LOGS */}
            {tab === "deliveries" && <DeliveriesPanel />}
            {tab === "notifications" && <AdminNotificationsPanel />}
            {tab === "bugs" && <AdminBugReportsPanel />}
            {tab === "audit" && (
              <div className="space-y-2 max-h-[560px] overflow-y-auto">
                {auditLogs.map((log) => (
                  <div key={log.id} className="rounded-xl border border-white/10 bg-[#0D0D0F] p-3 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-bold text-[#FFB800]">{log.actor}</span>{" "}
                        <span className="font-mono text-zinc-200">{log.action}</span>
                      </div>
                      <span className="text-[11px] text-zinc-500">
                        {log.createdAt.replace("T", " ").slice(0, 19)}
                      </span>
                    </div>
                    {Object.keys(log.details || {}).length > 0 && (
                      <pre className="mt-1.5 overflow-x-auto text-[10px] text-zinc-400">
                        {JSON.stringify(log.details)}
                      </pre>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
