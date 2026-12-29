"use client";

import React, { useState, useRef, useEffect } from "react";
import Link from "next/link";
import {
  LayoutDashboard,
  User,
  Palette,
  Wind,
  Settings,
  Shield,
  Coins,
  History,
  LogOut,
  Copy,
  Check,
  Upload,
  Trash2,
  Download,
  Lock,
  KeyRound,
  Smartphone,
  Laptop,
  CheckCircle2,
  Clock,
  MessageCircle,
  Loader2,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import { SITE_CONFIG } from "@/data/mockData";
import SkinViewer3D, { type SkinModel } from "@/components/SkinViewer3D";
import MinecraftAvatar from "@/components/MinecraftAvatar";
import { BrandLoader } from "@/components/PageLoader";
import { evaluatePasswordStrength, validateMinecraftNickname } from "@/lib/minecraft/validation";
import {
  uploadSkinAction,
  equipSkinAction,
  deleteSkinAction,
  uploadCustomCapeAction,
  equipCustomCapeAction,
  deleteCustomCapeAction,
} from "@/actions/assets";
import { Bell, Bug } from "lucide-react";
import NotificationsPanel from "@/components/dashboard/NotificationsPanel";
import BugReportsPanel from "@/components/dashboard/BugReportsPanel";

type DashTab =
  | "overview"
  | "skins"
  | "capes"
  | "settings"
  | "security"
  | "balance"
  | "purchases"
  | "notifications"
  | "bugs";

interface CustomCapeItem {
  id: string;
  name: string;
  url: string;
  date: string;
}

export default function DashboardPage() {
  const {
    t,
    locale,
    setLocale,
    user,
    authLoading,
    activeSkinUrl,
    setActiveSkinUrl,
    activeCapeUrl,
    setActiveCapeUrl,
    refreshUser,
    setAuthModal,
    logoutMock,
    pushToast,
  } = useApp();
  const d = t.dashboard;

  const [tab, setTab] = useState<DashTab>("overview");
  const [initialNotifId, setInitialNotifId] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const sp = new URLSearchParams(window.location.search);
    const tParam = sp.get("tab") as DashTab | null;
    if (tParam && ["overview", "skins", "capes", "settings", "security", "balance", "purchases", "notifications", "bugs"].includes(tParam)) {
      setTab(tParam);
    }
    const idParam = sp.get("id");
    if (idParam) setInitialNotifId(idParam);
  }, []);
  const [copiedUuid, setCopiedUuid] = useState(false);

  const [skinModel, setSkinModel] = useState<SkinModel>(user?.activeSkinModel || "classic");
  const [skinHistory, setSkinHistory] = useState<
    { id: string; name: string; url: string; model: SkinModel; date: string }[]
  >([]);
  const [isSavingSkin, setIsSavingSkin] = useState(false);
  const skinInputRef = useRef<HTMLInputElement | null>(null);

  const [customCapes, setCustomCapes] = useState<CustomCapeItem[]>([]);
  const [isSavingCape, setIsSavingCape] = useState(false);
  const capeInputRef = useRef<HTMLInputElement | null>(null);

  const [newNick, setNewNick] = useState("");
  const [nickStatus, setNickStatus] = useState<string | null>(null);

  const [newPassword, setNewPassword] = useState("");
  const [emailAlerts, setEmailAlerts] = useState(true);
  const [securityAlerts, setSecurityAlerts] = useState(true);
  const [visibility, setVisibility] = useState<"public" | "friends" | "private">("public");

  useEffect(() => {
    if (!user) {
      setSkinHistory([]);
      setCustomCapes([]);
      return;
    }
    if (user.activeSkinModel) setSkinModel(user.activeSkinModel);
    if (user.skins) {
      setSkinHistory(
        user.skins.map((s) => ({ id: s.id, name: s.name, url: s.url, model: s.model, date: s.date }))
      );
    }
    if (user.capes) {
      setCustomCapes(
        user.capes.map((c) => ({ id: c.id, name: c.name, url: c.url, date: c.date }))
      );
    }
  }, [user]);

  const playerUuid = user?.playerUuid || d.overview.uuidUnassigned;
  const nextNickDate = new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10);

  if (authLoading) {
    return <BrandLoader />;
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-md px-4 py-24 text-center space-y-5">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-[#FFB800]/30 bg-[#18181B] text-[#FFB800]">
          <Lock className="h-7 w-7" />
        </div>
        <h1 className="text-2xl font-extrabold text-white">{d.title}</h1>
        <p className="text-sm text-zinc-400">{d.signInPrompt}</p>
        <button
          onClick={() => setAuthModal("login")}
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#FFB800] to-[#FF8A00] px-7 py-3 text-sm font-bold text-black hover:brightness-110 cursor-pointer"
        >
          <User className="h-4 w-4" />
          {t.nav.account}
        </button>
      </div>
    );
  }

  const copyUuid = () => {
    navigator.clipboard?.writeText(playerUuid);
    setCopiedUuid(true);
    pushToast(d.overview.uuidCopied, "info");
    setTimeout(() => setCopiedUuid(false), 1800);
  };

  const handleSkinFile = async (file?: File) => {
    if (!file) return;
    if (file.type !== "image/png") {
      pushToast(d.skins.errPng, "error");
      return;
    }
    if (file.size > 1024 * 1024) {
      pushToast(d.skins.errSize, "error");
      return;
    }
    setIsSavingSkin(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("model", skinModel);
      fd.append("name", file.name.replace(/\.png$/i, "").slice(0, 24));
      const res = await uploadSkinAction(fd);
      if (!res.ok || !res.data) {
        pushToast(res.message || d.skins.errSave, "error");
        return;
      }
      setActiveSkinUrl(res.data.url);
      setSkinHistory((prev) => [
        {
          id: res.data!.id,
          name: res.data!.name,
          url: res.data!.url,
          model: res.data!.model,
          date: res.data!.date,
        },
        ...prev,
      ]);
      await refreshUser();
      pushToast(d.skins.toastSaved, "success");
    } finally {
      setIsSavingSkin(false);
    }
  };

  const handleCapeFile = async (file?: File) => {
    if (!file) return;
    if (file.type !== "image/png") {
      pushToast(d.capes.errPng, "error");
      return;
    }
    if (file.size > 1024 * 1024) {
      pushToast(d.capes.errSize, "error");
      return;
    }
    setIsSavingCape(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("name", file.name.replace(/\.png$/i, "").slice(0, 24));
      const res = await uploadCustomCapeAction(fd);
      if (!res.ok || !res.data) {
        pushToast(res.message || d.capes.errSave, "error");
        return;
      }
      setCustomCapes((prev) => [
        { id: res.data!.id, name: res.data!.name, url: res.data!.url, date: res.data!.date },
        ...prev,
      ]);
      setActiveCapeUrl(res.data.url);
      await refreshUser();
      pushToast(d.capes.toastSaved, "success");
    } finally {
      setIsSavingCape(false);
    }
  };

  const checkNick = () => {
    const res = validateMinecraftNickname(newNick);
    if (!res.valid) {
      setNickStatus(res.code === "RESERVED" ? d.settings.nickReserved : d.settings.nickInvalid);
      return;
    }
    setNickStatus(`${res.normalized} — ${d.settings.nickValid}`);
  };

  const pwStrength = evaluatePasswordStrength(newPassword);

  const navItems: {
    id: DashTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { id: "overview", label: d.tabs.overview, icon: LayoutDashboard },
    { id: "skins", label: d.tabs.skins, icon: Palette },
    { id: "capes", label: d.tabs.capes, icon: Wind },
    { id: "settings", label: d.tabs.settings, icon: Settings },
    { id: "security", label: d.tabs.security, icon: Shield },
    { id: "balance", label: d.tabs.balance, icon: Coins },
    { id: "purchases", label: d.tabs.purchases, icon: History },
    { id: "notifications", label: locale === "ka" ? "შეტყობინებები" : locale === "ru" ? "Уведомления" : "Notifications", icon: Bell },
    { id: "bugs", label: locale === "ka" ? "ბაგები" : locale === "ru" ? "Баги" : "Bug Reports", icon: Bug },
  ];

  return (
    <div className="mx-auto w-full max-w-7xl overflow-x-hidden px-3 py-6 sm:px-6 sm:py-10">
      <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-12">
        <aside className="min-w-0 lg:col-span-3">
          <div className="rounded-2xl border border-white/10 bg-[#18181B] p-4 space-y-4">
            <div className="flex items-center gap-3 border-b border-white/10 pb-4">
              <MinecraftAvatar
                skinUrl={activeSkinUrl}
                size={48}
                alt={user.username}
                className="h-12 w-12 rounded-xl border border-[#FFB800]/30"
              />
              <div className="min-w-0">
                <p className="truncate font-extrabold text-white">{user.username}</p>
                <span
                  className="inline-block rounded-md px-2 py-0.5 text-[11px] font-bold"
                  style={{ backgroundColor: `${user.rankColor}22`, color: user.rankColor }}
                >
                  {user.rank}
                </span>
              </div>
            </div>

            <nav className="flex gap-1.5 overflow-x-auto pb-2 snap-x snap-mandatory lg:flex-col lg:overflow-visible lg:pb-0">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTab(item.id)}
                    className={`flex shrink-0 snap-start items-center gap-2 whitespace-nowrap rounded-xl px-3 py-2 text-xs sm:text-sm font-semibold transition cursor-pointer ${
                      active
                        ? "bg-[#FFB800] text-black"
                        : "text-zinc-300 hover:bg-white/5 hover:text-[#FFB800]"
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    {item.label}
                  </button>
                );
              })}

              <button
                type="button"
                onClick={logoutMock}
                className="flex shrink-0 snap-start items-center gap-2 whitespace-nowrap rounded-xl px-3 py-2 text-xs sm:text-sm font-semibold text-red-400 hover:bg-red-500/10 cursor-pointer lg:mt-2 lg:border-t lg:border-white/10 lg:pt-3"
              >
                <LogOut className="h-4 w-4 shrink-0" />
                {d.logout}
              </button>
            </nav>
          </div>
        </aside>

        <div className="min-w-0 lg:col-span-9 space-y-5 sm:space-y-6">
          {tab === "overview" && (
            <div className="rounded-2xl border border-white/10 bg-[#18181B] p-4 sm:p-6 md:p-8 space-y-5 sm:space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <MinecraftAvatar
                    skinUrl={activeSkinUrl}
                    size={76}
                    alt={user.username}
                    className="h-[76px] w-[76px] rounded-2xl border-2 border-[#FFB800]/40 shadow-lg"
                  />
                  <div>
                    <p className="text-xs font-bold uppercase tracking-widest text-[#FFB800]">
                      Hive Modded MC
                    </p>
                    <h1 className="text-2xl sm:text-3xl font-extrabold text-white">
                      {user.username}
                    </h1>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#22C55E]/15 px-3 py-1 text-xs font-bold text-[#22C55E]">
                  <CheckCircle2 className="h-3.5 w-3.5" /> {d.overview.statusActive}
                </span>
              </div>

              <div className="flex items-center justify-between rounded-xl border border-white/10 bg-[#0D0D0F] px-4 py-3">
                <div className="min-w-0">
                  <p className="text-[11px] uppercase tracking-wider text-zinc-500">
                    {d.overview.uuidLabel}
                  </p>
                  <p className="truncate font-mono text-xs text-zinc-200">{playerUuid}</p>
                </div>
                <button
                  onClick={copyUuid}
                  className="ml-2 rounded-lg border border-white/10 p-2 text-zinc-300 hover:text-[#FFB800] cursor-pointer"
                >
                  {copiedUuid ? (
                    <Check className="h-4 w-4 text-[#22C55E]" />
                  ) : (
                    <Copy className="h-4 w-4" />
                  )}
                </button>
              </div>

              <div className="grid grid-cols-1 gap-2.5 xs:grid-cols-2 sm:grid-cols-3 sm:gap-3">
                <div className="rounded-xl border border-white/10 bg-[#0D0D0F] p-4">
                  <p className="text-[11px] text-zinc-500">{d.tabs.balance}</p>
                  <p className="mt-1 text-xl font-extrabold text-[#FFB800]">
                    {user.hiveCoins.toLocaleString()} HC
                  </p>
                </div>
                <div className="rounded-xl border border-white/10 bg-[#0D0D0F] p-4">
                  <p className="text-[11px] text-zinc-500">{d.rank}</p>
                  <p className="mt-1 text-xl font-extrabold" style={{ color: user.rankColor }}>
                    {user.rank}
                  </p>
                </div>
                <div className="rounded-xl border border-white/10 bg-[#0D0D0F] p-4">
                  <p className="text-[11px] text-zinc-500">{d.playtime}</p>
                  <p className="mt-1 text-xl font-extrabold text-white">
                    {user.playtimeHours}
                    {d.hours}
                  </p>
                </div>
                <div className="rounded-xl border border-white/10 bg-[#0D0D0F] p-4">
                  <p className="text-[11px] text-zinc-500">{d.registered}</p>
                  <p className="mt-1 text-sm font-bold text-zinc-200">{user.registeredAt}</p>
                </div>
                <div className="rounded-xl border border-white/10 bg-[#0D0D0F] p-4">
                  <p className="text-[11px] text-zinc-500">{d.overview.lastLogin}</p>
                  <p className="mt-1 text-sm font-bold text-zinc-200">{d.overview.justNow}</p>
                </div>
                <div className="rounded-xl border border-white/10 bg-[#0D0D0F] p-4">
                  <p className="text-[11px] text-zinc-500">{d.overview.email}</p>
                  <p
                    className={`mt-1 text-sm font-bold ${
                      user.emailVerified ? "text-[#22C55E]" : "text-amber-400"
                    }`}
                  >
                    {user.emailVerified ? d.overview.verified : d.overview.unverified}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-2.5 pt-1">
                <button
                  onClick={() => setTab("skins")}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#FFB800] px-4 py-2.5 text-xs font-bold text-black hover:brightness-110 cursor-pointer"
                >
                  <Palette className="h-3.5 w-3.5" />
                  {d.overview.customizeSkin}
                </button>
                <button
                  onClick={() => setTab("capes")}
                  className="inline-flex items-center gap-2 rounded-xl border border-white/15 px-4 py-2.5 text-xs font-bold text-white hover:border-[#FFB800]/50 cursor-pointer"
                >
                  <Wind className="h-3.5 w-3.5" />
                  {d.overview.manageCapes}
                </button>
                <Link
                  href="/store"
                  className="inline-flex items-center gap-2 rounded-xl border border-[#FFB800]/35 px-4 py-2.5 text-xs font-bold text-[#FFB800] hover:bg-[#FFB800]/10"
                >
                  {d.overview.openStore}
                </Link>
              </div>
            </div>
          )}

          {tab === "skins" && (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-12 md:gap-6">
              <div className="min-w-0 md:col-span-5">
                <SkinViewer3D
                  skinUrl={activeSkinUrl}
                  capeUrl={activeCapeUrl}
                  model={skinModel}
                  width={280}
                  height={360}
                />
              </div>
              <div className="min-w-0 md:col-span-7 space-y-4">
                <div className="rounded-2xl border border-white/10 bg-[#18181B] p-4 sm:p-6 space-y-4">
                  <h2 className="text-xl font-extrabold text-white">{d.tabs.skins}</h2>
                  <p className="text-xs text-zinc-400">{d.skins.hint}</p>

                  <div
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      handleSkinFile(e.dataTransfer.files?.[0]);
                    }}
                    onClick={() => skinInputRef.current?.click()}
                    className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-[#FFB800]/35 bg-[#0D0D0F] p-5 sm:p-8 text-center hover:border-[#FFB800]"
                  >
                    {isSavingSkin ? (
                      <Loader2 className="h-8 w-8 animate-spin text-[#FFB800]" />
                    ) : (
                      <Upload className="h-8 w-8 text-[#FFB800]" />
                    )}
                    <p className="text-sm font-bold text-white">
                      {isSavingSkin ? d.skins.saving : d.skins.dropTitle}
                    </p>
                    <p className="text-xs text-zinc-500">{d.skins.dropSub}</p>
                    <input
                      ref={skinInputRef}
                      type="file"
                      accept="image/png"
                      className="hidden"
                      onChange={(e) => handleSkinFile(e.target.files?.[0])}
                    />
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {(["classic", "slim"] as SkinModel[]).map((m) => (
                      <button
                        key={m}
                        onClick={() => setSkinModel(m)}
                        className={`rounded-lg px-3.5 py-2 text-xs font-bold cursor-pointer ${
                          skinModel === m
                            ? "bg-[#FFB800] text-black"
                            : "border border-white/10 text-zinc-300"
                        }`}
                      >
                        {m === "classic" ? d.skins.classic : d.skins.slim}
                      </button>
                    ))}
                    <button
                      disabled={isSavingSkin}
                      onClick={async () => {
                        setIsSavingSkin(true);
                        const res = await equipSkinAction(null);
                        setIsSavingSkin(false);
                        if (!res.ok) {
                          pushToast(res.message || d.skins.errReset, "error");
                          return;
                        }
                        setActiveSkinUrl("/images/default-skin.png");
                        await refreshUser();
                        pushToast(d.skins.toastReset, "info");
                      }}
                      className="rounded-lg border border-white/15 px-3.5 py-2 text-xs font-bold text-zinc-300 hover:text-white cursor-pointer disabled:opacity-50"
                    >
                      {d.skins.resetDefault}
                    </button>
                    <a
                      href={activeSkinUrl}
                      download={`${user.username}-skin.png`}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#FFB800]/40 px-3.5 py-2 text-xs font-bold text-[#FFB800]"
                    >
                      <Download className="h-3.5 w-3.5" /> {d.skins.download}
                    </a>
                  </div>

                  <div className="space-y-2 pt-2">
                    <p className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                      {d.skins.historyTitle}
                    </p>
                    {skinHistory.length === 0 ? (
                      <p className="text-xs text-zinc-500">{d.skins.historyEmpty}</p>
                    ) : (
                      skinHistory.map((item) => (
                        <div
                          key={item.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#0D0D0F] px-3 py-2"
                        >
                          <div className="flex items-center gap-2.5">
                            <MinecraftAvatar skinUrl={item.url} size={28} />
                            <span className="text-sm font-semibold text-white">
                              {item.name} ({item.model === "classic" ? d.skins.classic : d.skins.slim})
                            </span>
                          </div>
                          <div className="flex gap-2">
                            <button
                              disabled={isSavingSkin}
                              onClick={async () => {
                                setIsSavingSkin(true);
                                const res = await equipSkinAction(item.id);
                                setIsSavingSkin(false);
                                if (!res.ok) {
                                  pushToast(res.message || d.skins.errApply, "error");
                                  return;
                                }
                                setActiveSkinUrl(item.url);
                                setSkinModel(item.model);
                                await refreshUser();
                                pushToast(d.skins.toastApplied, "success");
                              }}
                              className="text-xs font-bold text-[#FFB800] cursor-pointer disabled:opacity-50"
                            >
                              {d.skins.apply}
                            </button>
                            <button
                              disabled={isSavingSkin}
                              onClick={async () => {
                                setIsSavingSkin(true);
                                const res = await deleteSkinAction(item.id);
                                setIsSavingSkin(false);
                                if (!res.ok) {
                                  pushToast(res.message || d.skins.errDelete, "error");
                                  return;
                                }
                                setSkinHistory((p) => p.filter((s) => s.id !== item.id));
                                if (res.data?.resetToDefault) {
                                  setActiveSkinUrl("/images/default-skin.png");
                                }
                                await refreshUser();
                                pushToast(d.skins.toastDeleted, "info");
                              }}
                              className="text-red-400 cursor-pointer disabled:opacity-50"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {tab === "capes" && (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-12 md:gap-6">
              <div className="min-w-0 md:col-span-5">
                <SkinViewer3D
                  skinUrl={activeSkinUrl}
                  capeUrl={activeCapeUrl}
                  model={skinModel}
                  width={280}
                  height={360}
                />
              </div>
              <div className="min-w-0 md:col-span-7 space-y-4">
                <div className="rounded-2xl border border-white/10 bg-[#18181B] p-4 sm:p-6 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h2 className="text-xl font-extrabold text-white">{d.tabs.capes}</h2>
                      <p className="mt-1 text-xs text-zinc-400">{d.capes.hint}</p>
                    </div>
                    {activeCapeUrl && (
                      <button
                        disabled={isSavingCape}
                        onClick={async () => {
                          setIsSavingCape(true);
                          const res = await equipCustomCapeAction(null);
                          setIsSavingCape(false);
                          if (!res.ok) {
                            pushToast(res.message || d.capes.errUnequip, "error");
                            return;
                          }
                          setActiveCapeUrl(null);
                          await refreshUser();
                          pushToast(d.capes.toastRemoved, "info");
                        }}
                        className="rounded-lg border border-white/15 px-3 py-1.5 text-xs font-bold text-zinc-300 hover:text-white cursor-pointer whitespace-nowrap disabled:opacity-50"
                      >
                        {d.capes.unequip}
                      </button>
                    )}
                  </div>

                  <div
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      handleCapeFile(e.dataTransfer.files?.[0]);
                    }}
                    onClick={() => capeInputRef.current?.click()}
                    className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-[#FFB800]/35 bg-[#0D0D0F] p-5 sm:p-8 text-center hover:border-[#FFB800]"
                  >
                    {isSavingCape ? (
                      <Loader2 className="h-8 w-8 animate-spin text-[#FFB800]" />
                    ) : (
                      <Upload className="h-8 w-8 text-[#FFB800]" />
                    )}
                    <p className="text-sm font-bold text-white">
                      {isSavingCape ? d.capes.saving : d.capes.dropTitle}
                    </p>
                    <p className="text-xs text-zinc-500">{d.capes.dropSub}</p>
                    <input
                      ref={capeInputRef}
                      type="file"
                      accept="image/png"
                      className="hidden"
                      onChange={(e) => handleCapeFile(e.target.files?.[0])}
                    />
                  </div>

                  <div className="space-y-2 pt-2">
                    <p className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                      {d.capes.yourCapes}
                    </p>
                    {customCapes.length === 0 ? (
                      <p className="text-xs text-zinc-500">{d.capes.empty}</p>
                    ) : (
                      customCapes.map((cape) => {
                        const equipped = activeCapeUrl === cape.url;
                        return (
                          <div
                            key={cape.id}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#0D0D0F] px-3.5 py-2.5"
                          >
                            <div className="min-w-0">
                              <p className="truncate text-sm font-semibold text-white">
                                {cape.name}
                              </p>
                              <p className="text-[11px] text-zinc-500">{cape.date}</p>
                            </div>
                            <div className="flex items-center gap-2">
                              <button
                                disabled={isSavingCape}
                                onClick={async () => {
                                  setIsSavingCape(true);
                                  const res = await equipCustomCapeAction(equipped ? null : cape.id);
                                  setIsSavingCape(false);
                                  if (!res.ok) {
                                    pushToast(res.message || d.capes.errUpdate, "error");
                                    return;
                                  }
                                  setActiveCapeUrl(equipped ? null : cape.url);
                                  await refreshUser();
                                  pushToast(
                                    equipped ? d.capes.toastRemoved : `${d.capes.toastEquipped}: ${cape.name}`,
                                    "success"
                                  );
                                }}
                                className={`rounded-lg px-3 py-1.5 text-xs font-bold cursor-pointer disabled:opacity-50 ${
                                  equipped
                                    ? "bg-[#22C55E]/20 text-[#22C55E]"
                                    : "bg-[#FFB800] text-black hover:brightness-110"
                                }`}
                              >
                                {equipped ? d.capes.equipped : d.capes.equip}
                              </button>
                              <button
                                disabled={isSavingCape}
                                onClick={async () => {
                                  setIsSavingCape(true);
                                  const res = await deleteCustomCapeAction(cape.id);
                                  setIsSavingCape(false);
                                  if (!res.ok) {
                                    pushToast(res.message || d.capes.errDelete, "error");
                                    return;
                                  }
                                  if (equipped) setActiveCapeUrl(null);
                                  setCustomCapes((p) => p.filter((c) => c.id !== cape.id));
                                  await refreshUser();
                                  pushToast(d.capes.toastDeleted, "info");
                                }}
                                className="rounded-lg p-1.5 text-red-400 hover:bg-red-500/10 cursor-pointer disabled:opacity-50"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {tab === "settings" && (
            <div className="space-y-6">
              <div className="rounded-2xl border border-white/10 bg-[#18181B] p-4 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-xl font-extrabold text-white">{d.settings.nicknameTitle}</h2>
                  <span className="inline-flex items-center gap-1 rounded-lg bg-[#FFB800]/10 px-2.5 py-1 text-xs font-semibold text-[#FFB800]">
                    <Clock className="h-3.5 w-3.5" /> {d.settings.cooldownBadge}
                  </span>
                </div>
                <p className="text-xs text-zinc-400">
                  {d.settings.nicknameDesc} (
                  <span className="font-mono text-zinc-300">{playerUuid}</span>).{" "}
                  {d.settings.nicknameKeep}
                </p>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <input
                    value={newNick}
                    onChange={(e) => setNewNick(e.target.value)}
                    placeholder={d.settings.nicknamePlaceholder}
                    className="flex-1 rounded-xl border border-white/10 bg-[#0D0D0F] px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#FFB800]"
                  />
                  <button
                    onClick={checkNick}
                    className="rounded-xl border border-[#FFB800]/40 px-4 py-2.5 text-sm font-bold text-[#FFB800] hover:bg-[#FFB800]/10 cursor-pointer"
                  >
                    {d.settings.checkAvailability}
                  </button>
                </div>
                {nickStatus && <p className="text-xs font-semibold text-[#22C55E]">{nickStatus}</p>}
                <p className="text-[11px] text-zinc-500">
                  {d.settings.nextChangeDate} {nextNickDate}
                </p>
              </div>

              <div className="rounded-2xl border border-white/10 bg-[#18181B] p-4 sm:p-6 space-y-4">
                <h2 className="text-lg font-extrabold text-white">{d.settings.preferencesTitle}</h2>
                <div className="flex flex-wrap gap-2">
                  {(["ka", "en", "ru"] as const).map((loc) => (
                    <button
                      key={loc}
                      onClick={() => setLocale(loc)}
                      className={`rounded-lg px-4 py-2 text-xs font-bold uppercase cursor-pointer ${
                        locale === loc
                          ? "bg-[#FFB800] text-black"
                          : "border border-white/10 text-zinc-300"
                      }`}
                    >
                      {loc}
                    </button>
                  ))}
                </div>
                <div className="space-y-2 text-sm text-zinc-300">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={emailAlerts}
                      onChange={(e) => setEmailAlerts(e.target.checked)}
                      className="accent-[#FFB800]"
                    />
                    {d.settings.emailAlerts}
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={securityAlerts}
                      onChange={(e) => setSecurityAlerts(e.target.checked)}
                      className="accent-[#FFB800]"
                    />
                    {d.settings.securityAlerts}
                  </label>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-xs text-zinc-400">{d.settings.visibilityLabel}</span>
                  <select
                    value={visibility}
                    onChange={(e) =>
                      setVisibility(e.target.value as "public" | "friends" | "private")
                    }
                    className="rounded-lg border border-white/10 bg-[#0D0D0F] px-3 py-1.5 text-xs text-white"
                  >
                    <option value="public">{d.settings.visPublic}</option>
                    <option value="friends">{d.settings.visFriends}</option>
                    <option value="private">{d.settings.visPrivate}</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          {tab === "security" && (
            <div className="space-y-6">
              <div className="rounded-2xl border border-white/10 bg-[#18181B] p-4 sm:p-6 space-y-4">
                <h2 className="text-xl font-extrabold text-white flex items-center gap-2">
                  <KeyRound className="h-5 w-5 text-[#FFB800]" /> {d.changePassword}
                </h2>
                <p className="text-xs text-zinc-400">{d.security.passwordHint}</p>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder={d.security.passwordPlaceholder}
                  className="w-full rounded-xl border border-white/10 bg-[#0D0D0F] px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#FFB800]"
                />
                {newPassword && (
                  <div className="flex items-center gap-2">
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
                      <div
                        className="h-full bg-[#FFB800] transition-all"
                        style={{ width: `${(pwStrength.score / 4) * 100}%` }}
                      />
                    </div>
                    <span className="text-xs font-bold uppercase text-zinc-300">
                      {pwStrength.label}
                    </span>
                  </div>
                )}
                <button
                  onClick={() => pushToast(d.security.passwordToast, "info")}
                  className="rounded-xl bg-[#FFB800] px-5 py-2.5 text-xs font-bold text-black hover:brightness-110 cursor-pointer"
                >
                  {d.security.updatePassword}
                </button>
              </div>

              <div className="rounded-2xl border border-white/10 bg-[#18181B] p-6 space-y-3">
                <h3 className="font-bold text-white flex items-center gap-2">
                  <Smartphone className="h-4 w-4 text-[#FFB800]" /> {d.security.sessionsTitle}
                </h3>
                <div className="flex items-center justify-between rounded-xl border border-white/10 bg-[#0D0D0F] p-3">
                  <div className="flex items-center gap-3">
                    <Laptop className="h-5 w-5 text-[#22C55E]" />
                    <div>
                      <p className="text-sm font-bold text-white">{d.security.currentBrowser}</p>
                      <p className="text-xs text-zinc-500">{d.security.activeNow}</p>
                    </div>
                  </div>
                  <span className="rounded-full bg-[#22C55E]/15 px-2.5 py-0.5 text-[11px] font-bold text-[#22C55E]">
                    {d.security.currentBadge}
                  </span>
                </div>
                <button
                  onClick={() => pushToast(d.security.revokedToast, "info")}
                  className="rounded-lg border border-red-500/35 px-4 py-2 text-xs font-bold text-red-400 hover:bg-red-500/10 cursor-pointer"
                >
                  {d.security.logoutAll}
                </button>
              </div>

              <div className="rounded-2xl border border-[#5865F2]/30 bg-[#5865F2]/10 p-6 space-y-3">
                <h3 className="flex items-center gap-2 font-bold text-white">
                  <MessageCircle className="h-4 w-4 text-[#8B9DFF]" />
                  {d.security.deletionTitle}
                </h3>
                <p className="text-xs text-zinc-300 leading-relaxed">
                  {d.security.deletionDesc}
                </p>
                <a
                  href={SITE_CONFIG.discordUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-xl bg-[#5865F2] px-5 py-2.5 text-xs font-bold text-white hover:brightness-110"
                >
                  <MessageCircle className="h-4 w-4" />
                  {d.security.discordSupport}
                </a>
              </div>
            </div>
          )}

          {tab === "balance" && (
            <div className="rounded-2xl border border-white/10 bg-[#18181B] p-4 sm:p-6 space-y-4">
              <p className="text-xs font-bold uppercase tracking-widest text-[#FFB800]">
                {d.balance}
              </p>
              <p className="text-4xl font-extrabold text-white">
                {user.hiveCoins.toLocaleString()} <span className="text-[#FFB800]">HC</span>
              </p>
              <p className="text-xs text-zinc-400">
                {d.balanceSection.rateLabel}{" "}
                <strong className="text-white">{d.balanceSection.rateValue}</strong>
              </p>
              <div className="rounded-xl border border-[#FFB800]/25 bg-[#FFB800]/10 p-4 text-xs text-amber-200">
                {d.balanceSection.disabledNotice}
              </div>
            </div>
          )}

          {tab === "purchases" && (
            <div className="rounded-2xl border border-white/10 bg-[#18181B] p-4 sm:p-6 space-y-4">
              <h2 className="text-xl font-extrabold text-white">{d.purchases}</h2>
              {user.purchases.length === 0 ? (
                <p className="text-sm text-zinc-500">{d.purchasesSection.empty}</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-white/10 text-xs text-zinc-400">
                        <th className="py-2 pr-4">{d.purchasesSection.colId}</th>
                        <th className="py-2 pr-4">{d.purchasesSection.colItem}</th>
                        <th className="py-2 pr-4">{d.purchasesSection.colAmount}</th>
                        <th className="py-2">{d.purchasesSection.colDate}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {user.purchases.map((p) => (
                        <tr key={p.id} className="border-b border-white/5 text-zinc-200">
                          <td className="py-2.5 pr-4 font-mono text-xs text-zinc-400">{p.id}</td>
                          <td className="py-2.5 pr-4 font-semibold">{p.item}</td>
                          <td className="py-2.5 pr-4 font-bold text-[#FFB800]">
                            {p.amountHC.toLocaleString()} HC
                          </td>
                          <td className="py-2.5 text-zinc-400">{p.date}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {tab === "notifications" && (
            <div className="rounded-2xl border border-white/10 bg-[#18181B] p-4 sm:p-6">
              <NotificationsPanel initialSelectedId={initialNotifId} />
            </div>
          )}

          {tab === "bugs" && (
            <div className="rounded-2xl border border-white/10 bg-[#18181B] p-4 sm:p-6">
              <BugReportsPanel />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
