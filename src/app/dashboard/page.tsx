"use client";

import React, { useState, useRef } from "react";
import Link from "next/link";
import Image from "next/image";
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
  AlertTriangle,
  KeyRound,
  Smartphone,
  Laptop,
  CheckCircle2,
  Clock,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import SkinViewer3D, { type SkinModel } from "@/components/SkinViewer3D";
import { evaluatePasswordStrength, validateMinecraftNickname } from "@/lib/minecraft/validation";

type DashTab =
  | "overview"
  | "character"
  | "skins"
  | "capes"
  | "settings"
  | "security"
  | "balance"
  | "purchases";

const TAB_LABELS = {
  ka: {
    overview: "მიმოხილვა",
    character: "პერსონაჟი",
    skins: "სკინები",
    capes: "მოსასხამები",
    settings: "პარამეტრები",
    security: "უსაფრთხოება",
    balance: "Hive Coins",
    purchases: "შესყიდვები",
    logout: "გამოსვლა",
  },
  en: {
    overview: "Overview",
    character: "Character",
    skins: "Skins",
    capes: "Capes",
    settings: "Settings",
    security: "Security",
    balance: "Hive Coins",
    purchases: "Purchases",
    logout: "Logout",
  },
  ru: {
    overview: "Обзор",
    character: "Персонаж",
    skins: "Скины",
    capes: "Плащи",
    settings: "Настройки",
    security: "Безопасность",
    balance: "Hive Coins",
    purchases: "Покупки",
    logout: "Выйти",
  },
} as const;

const CAPE_CATALOG = [
  { id: "default-honey", name: { ka: "თაფლის კლასიკა", en: "Classic Honey", ru: "Классический мёд" }, category: "default", owned: true, color: "#FFB800" },
  { id: "rank-royal", name: { ka: "სამეფო ფრთები", en: "Royal Wings", ru: "Королевские крылья" }, category: "rank", owned: false, color: "#C084FC" },
  { id: "premium-amber", name: { ka: "ქარვის ბრწყინვა", en: "Amber Radiance", ru: "Янтарное сияние" }, category: "premium", owned: false, color: "#FF8A00" },
  { id: "seasonal-winter", name: { ka: "ზამთრის სკა", en: "Winter Hive", ru: "Зимний улей" }, category: "seasonal", owned: false, color: "#38BDF8" },
  { id: "event-champion", name: { ka: "ტურნირის ჩემპიონი", en: "Event Champion", ru: "Чемпион ивента" }, category: "event", owned: false, color: "#22C55E" },
  { id: "limited-founder", name: { ka: "დამფუძნებელი", en: "Founder Edition", ru: "Основатель" }, category: "limited", owned: false, color: "#FACC15" },
  { id: "admin-core", name: { ka: "ადმინისტრაცია", en: "Staff Core", ru: "Персонал" }, category: "admin", owned: false, color: "#EF4444" },
];

export default function DashboardPage() {
  const { t, locale, setLocale, user, setAuthModal, logoutMock, pushToast } = useApp();
  const labels = TAB_LABELS[locale] || TAB_LABELS.en;

  const [tab, setTab] = useState<DashTab>("overview");
  const [copiedUuid, setCopiedUuid] = useState(false);

  // 3D character state
  const [skinUrl, setSkinUrl] = useState<string | null>(null);
  const [skinModel, setSkinModel] = useState<SkinModel>("classic");
  const [equippedCapeId, setEquippedCapeId] = useState<string | null>("default-honey");
  const [skinHistory, setSkinHistory] = useState<{ id: string; name: string; url: string; model: SkinModel; date: string }[]>([]);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Nickname management state
  const [newNick, setNewNick] = useState("");
  const [nickStatus, setNickStatus] = useState<string | null>(null);
  const [nickHistory] = useState<{ old: string; new: string; date: string }[]>([]);

  // Security state
  const [newPassword, setNewPassword] = useState("");
  const [deleteConfirm, setDeleteConfirm] = useState("");
  const [emailAlerts, setEmailAlerts] = useState(true);
  const [securityAlerts, setSecurityAlerts] = useState(true);
  const [visibility, setVisibility] = useState<"public" | "friends" | "private">("public");

  const playerUuid = user?.playerUuid || "Not assigned yet";
  const nextNickDate = new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10);

  if (!user) {
    return (
      <div className="mx-auto max-w-md px-4 py-24 text-center space-y-5">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-[#FFB800]/30 bg-[#18181B] text-[#FFB800]">
          <Lock className="h-7 w-7" />
        </div>
        <h1 className="text-2xl font-extrabold text-white">{t.nav.myProfile}</h1>
        <p className="text-sm text-zinc-400">
          {locale === "ka"
            ? "პირად კაბინეტში შესასვლელად გაიარეთ ავტორიზაცია."
            : locale === "ru"
              ? "Войдите в аккаунт для доступа к личному кабинету."
              : "Sign in to access your player dashboard."}
        </p>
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
    pushToast("UUID copied!", "info");
    setTimeout(() => setCopiedUuid(false), 1800);
  };

  const handleSkinFile = (file?: File) => {
    if (!file) return;
    if (file.type !== "image/png") {
      pushToast("Only PNG files are supported (64×64 or 64×32).", "error");
      return;
    }
    if (file.size > 1024 * 1024) {
      pushToast("Skin file must be under 1 MB.", "error");
      return;
    }
    const url = URL.createObjectURL(file);
    const img = new window.Image();
    img.onload = () => {
      const ok = img.width === 64 && (img.height === 64 || img.height === 32);
      if (!ok) {
        URL.revokeObjectURL(url);
        pushToast(`Invalid dimensions (${img.width}×${img.height}). Required: 64×64 or 64×32.`, "error");
        return;
      }
      setSkinUrl(url);
      setSkinHistory((prev) => [
        {
          id: `${Date.now()}`,
          name: file.name.replace(/\.png$/i, "").slice(0, 24),
          url,
          model: skinModel,
          date: new Date().toISOString().slice(0, 10),
        },
        ...prev,
      ]);
      pushToast("Skin preview updated! Ready to sync via Supabase Storage.", "success");
    };
    img.src = url;
  };

  const checkNick = () => {
    const res = validateMinecraftNickname(newNick);
    if (!res.valid) {
      setNickStatus(
        res.code === "RESERVED"
          ? "Reserved nickname — choose another."
          : "Must be 3–16 English letters, numbers, or underscores."
      );
      return;
    }
    setNickStatus(`"${res.normalized}" is valid! Available via Supabase RPC.`);
  };

  const pwStrength = evaluatePasswordStrength(newPassword);

  const navItems: { id: DashTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: "overview", label: labels.overview, icon: LayoutDashboard },
    { id: "character", label: labels.character, icon: User },
    { id: "skins", label: labels.skins, icon: Palette },
    { id: "capes", label: labels.capes, icon: Wind },
    { id: "settings", label: labels.settings, icon: Settings },
    { id: "security", label: labels.security, icon: Shield },
    { id: "balance", label: labels.balance, icon: Coins },
    { id: "purchases", label: labels.purchases, icon: History },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Desktop Sidebar & Mobile Nav */}
        <aside className="lg:col-span-3">
          <div className="rounded-2xl border border-white/10 bg-[#18181B] p-4 space-y-4">
            <div className="flex items-center gap-3 border-b border-white/10 pb-4">
              <Image
                src="/images/bee-wave.png"
                alt={user.username}
                width={48}
                height={48}
                className="h-12 w-12 rounded-xl border border-[#FFB800]/30 bg-[#0D0D0F] object-contain p-1"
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

            <nav className="flex gap-1.5 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTab(item.id)}
                    className={`flex items-center gap-2.5 whitespace-nowrap rounded-xl px-3 py-2.5 text-sm font-semibold transition cursor-pointer ${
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
                className="flex items-center gap-2.5 whitespace-nowrap rounded-xl px-3 py-2.5 text-sm font-semibold text-red-400 hover:bg-red-500/10 cursor-pointer lg:mt-2 lg:border-t lg:border-white/10 lg:pt-3"
              >
                <LogOut className="h-4 w-4 shrink-0" />
                {labels.logout}
              </button>
            </nav>
          </div>
        </aside>

        {/* Main Content Area */}
        <div className="lg:col-span-9 space-y-6">
          {/* OVERVIEW */}
          {tab === "overview" && (
            <div className="grid gap-6 md:grid-cols-12">
              <div className="md:col-span-5">
                <SkinViewer3D skinUrl={skinUrl} model={skinModel} width={280} height={360} />
              </div>
              <div className="md:col-span-7 space-y-4">
                <div className="rounded-2xl border border-white/10 bg-[#18181B] p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-widest text-[#FFB800]">Hive Modded MC</p>
                      <h1 className="text-2xl font-extrabold text-white">{user.username}</h1>
                    </div>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#22C55E]/15 px-3 py-1 text-xs font-bold text-[#22C55E]">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Active
                    </span>
                  </div>

                  <div className="flex items-center justify-between rounded-xl border border-white/10 bg-[#0D0D0F] px-3.5 py-2.5">
                    <div className="min-w-0">
                      <p className="text-[11px] uppercase tracking-wider text-zinc-500">Permanent Player UUID</p>
                      <p className="truncate font-mono text-xs text-zinc-200">{playerUuid}</p>
                    </div>
                    <button
                      onClick={copyUuid}
                      className="ml-2 rounded-lg border border-white/10 p-1.5 text-zinc-300 hover:text-[#FFB800] cursor-pointer"
                    >
                      {copiedUuid ? <Check className="h-4 w-4 text-[#22C55E]" /> : <Copy className="h-4 w-4" />}
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                    <div className="rounded-xl border border-white/10 bg-[#0D0D0F] p-3">
                      <p className="text-[11px] text-zinc-500">Hive Coins</p>
                      <p className="mt-1 text-lg font-extrabold text-[#FFB800]">{user.hiveCoins.toLocaleString()} HC</p>
                    </div>
                    <div className="rounded-xl border border-white/10 bg-[#0D0D0F] p-3">
                      <p className="text-[11px] text-zinc-500">Rank</p>
                      <p className="mt-1 text-lg font-extrabold" style={{ color: user.rankColor }}>{user.rank}</p>
                    </div>
                    <div className="rounded-xl border border-white/10 bg-[#0D0D0F] p-3">
                      <p className="text-[11px] text-zinc-500">Playtime</p>
                      <p className="mt-1 text-lg font-extrabold text-white">{user.playtimeHours}h</p>
                    </div>
                    <div className="rounded-xl border border-white/10 bg-[#0D0D0F] p-3">
                      <p className="text-[11px] text-zinc-500">Registered</p>
                      <p className="mt-1 text-sm font-bold text-zinc-200">{user.registeredAt}</p>
                    </div>
                    <div className="rounded-xl border border-white/10 bg-[#0D0D0F] p-3">
                      <p className="text-[11px] text-zinc-500">Last Login</p>
                      <p className="mt-1 text-sm font-bold text-zinc-200">Just now</p>
                    </div>
                    <div className="rounded-xl border border-white/10 bg-[#0D0D0F] p-3">
                      <p className="text-[11px] text-zinc-500">Email</p>
                      <p className={`mt-1 text-sm font-bold ${user.emailVerified ? "text-[#22C55E]" : "text-amber-400"}`}>{user.emailVerified ? "Verified" : "Unverified"}</p>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2 pt-2">
                    <button
                      onClick={() => setTab("skins")}
                      className="rounded-xl bg-[#FFB800] px-4 py-2 text-xs font-bold text-black hover:brightness-110 cursor-pointer"
                    >
                      Customize Skin
                    </button>
                    <button
                      onClick={() => setTab("capes")}
                      className="rounded-xl border border-white/15 px-4 py-2 text-xs font-bold text-white hover:border-[#FFB800]/50 cursor-pointer"
                    >
                      Equip Cape
                    </button>
                    <Link
                      href="/store"
                      className="rounded-xl border border-[#FFB800]/35 px-4 py-2 text-xs font-bold text-[#FFB800] hover:bg-[#FFB800]/10"
                    >
                      Open Store →
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* CHARACTER */}
          {tab === "character" && (
            <div className="rounded-2xl border border-white/10 bg-[#18181B] p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-xl font-extrabold text-white">{labels.character}</h2>
                <div className="flex gap-2">
                  {(["classic", "slim"] as SkinModel[]).map((m) => (
                    <button
                      key={m}
                      onClick={() => setSkinModel(m)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-bold capitalize cursor-pointer ${
                        skinModel === m ? "bg-[#FFB800] text-black" : "border border-white/10 text-zinc-300"
                      }`}
                    >
                      {m} Model
                    </button>
                  ))}
                </div>
              </div>
              <SkinViewer3D skinUrl={skinUrl} model={skinModel} width={420} height={440} />
            </div>
          )}

          {/* SKINS */}
          {tab === "skins" && (
            <div className="grid gap-6 md:grid-cols-12">
              <div className="md:col-span-5">
                <SkinViewer3D skinUrl={skinUrl} model={skinModel} width={280} height={360} />
              </div>
              <div className="md:col-span-7 space-y-4">
                <div className="rounded-2xl border border-white/10 bg-[#18181B] p-6 space-y-4">
                  <h2 className="text-xl font-extrabold text-white">{labels.skins}</h2>
                  <p className="text-xs text-zinc-400">PNG only · 64×64 modern or 64×32 legacy · max 1 MB</p>

                  <div
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      handleSkinFile(e.dataTransfer.files?.[0]);
                    }}
                    onClick={() => fileInputRef.current?.click()}
                    className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-[#FFB800]/35 bg-[#0D0D0F] p-8 text-center hover:border-[#FFB800]"
                  >
                    <Upload className="h-8 w-8 text-[#FFB800]" />
                    <p className="text-sm font-bold text-white">Drop Minecraft Skin PNG here</p>
                    <p className="text-xs text-zinc-500">or click to browse</p>
                    <input
                      ref={fileInputRef}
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
                        className={`rounded-lg px-3.5 py-2 text-xs font-bold capitalize cursor-pointer ${
                          skinModel === m ? "bg-[#FFB800] text-black" : "border border-white/10 text-zinc-300"
                        }`}
                      >
                        {m}
                      </button>
                    ))}
                    <button
                      onClick={() => { setSkinUrl(null); pushToast("Skin reset to default.", "info"); }}
                      className="rounded-lg border border-white/15 px-3.5 py-2 text-xs font-bold text-zinc-300 hover:text-white cursor-pointer"
                    >
                      Reset Default
                    </button>
                    {skinUrl && (
                      <a
                        href={skinUrl}
                        download={`${user.username}-skin.png`}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#FFB800]/40 px-3.5 py-2 text-xs font-bold text-[#FFB800]"
                      >
                        <Download className="h-3.5 w-3.5" /> Download
                      </a>
                    )}
                  </div>

                  <div className="space-y-2 pt-2">
                    <p className="text-xs font-bold uppercase tracking-wider text-zinc-400">Skin History</p>
                    {skinHistory.length === 0 ? (
                      <p className="text-xs text-zinc-500">No skins uploaded yet.</p>
                    ) : (
                      skinHistory.map((item) => (
                        <div key={item.id} className="flex items-center justify-between rounded-xl border border-white/10 bg-[#0D0D0F] px-3 py-2">
                          <span className="text-sm font-semibold text-white">{item.name} ({item.model})</span>
                          <div className="flex gap-2">
                            <button
                              onClick={() => { setSkinUrl(item.url); setSkinModel(item.model); }}
                              className="text-xs font-bold text-[#FFB800] cursor-pointer"
                            >
                              Apply
                            </button>
                            <button
                              onClick={() => setSkinHistory((p) => p.filter((s) => s.id !== item.id))}
                              className="text-red-400 cursor-pointer"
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

          {/* CAPES */}
          {tab === "capes" && (
            <div className="rounded-2xl border border-white/10 bg-[#18181B] p-6 space-y-5">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-extrabold text-white">{labels.capes}</h2>
                {equippedCapeId && (
                  <button
                    onClick={() => setEquippedCapeId(null)}
                    className="rounded-lg border border-white/15 px-3 py-1.5 text-xs font-bold text-zinc-300 cursor-pointer"
                  >
                    Unequip Cape
                  </button>
                )}
              </div>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {CAPE_CATALOG.map((cape) => {
                  const isEquipped = equippedCapeId === cape.id;
                  return (
                    <div key={cape.id} className="rounded-xl border border-white/10 bg-[#0D0D0F] p-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <span
                          className="rounded px-2 py-0.5 text-[10px] font-bold uppercase"
                          style={{ backgroundColor: `${cape.color}22`, color: cape.color }}
                        >
                          {cape.category}
                        </span>
                        {!cape.owned && <Lock className="h-3.5 w-3.5 text-zinc-500" />}
                      </div>
                      <p className="font-bold text-white">{cape.name[locale]}</p>
                      <button
                        disabled={!cape.owned}
                        onClick={() => {
                          setEquippedCapeId(cape.id);
                          pushToast(`Equipped ${cape.name[locale]}`, "success");
                        }}
                        className={`w-full rounded-lg py-2 text-xs font-bold transition ${
                          isEquipped
                            ? "bg-[#22C55E]/20 text-[#22C55E]"
                            : cape.owned
                              ? "bg-[#FFB800] text-black hover:brightness-110 cursor-pointer"
                              : "bg-white/5 text-zinc-500 cursor-not-allowed"
                        }`}
                      >
                        {isEquipped ? "Equipped" : cape.owned ? "Equip" : "Locked"}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ACCOUNT SETTINGS & NICKNAME */}
          {tab === "settings" && (
            <div className="space-y-6">
              <div className="rounded-2xl border border-white/10 bg-[#18181B] p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-xl font-extrabold text-white">Nickname Management</h2>
                  <span className="inline-flex items-center gap-1 rounded-lg bg-[#FFB800]/10 px-2.5 py-1 text-xs font-semibold text-[#FFB800]">
                    <Clock className="h-3.5 w-3.5" /> 30-day cooldown
                  </span>
                </div>
                <p className="text-xs text-zinc-400">
                  Changing your nickname never changes your permanent UUID (<span className="font-mono text-zinc-300">{playerUuid}</span>). All ranks, Hive Coins, skins, capes, and playtime stay linked.
                </p>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <input
                    value={newNick}
                    onChange={(e) => setNewNick(e.target.value)}
                    placeholder="New Minecraft nickname (3–16 chars)"
                    className="flex-1 rounded-xl border border-white/10 bg-[#0D0D0F] px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#FFB800]"
                  />
                  <button
                    onClick={checkNick}
                    className="rounded-xl border border-[#FFB800]/40 px-4 py-2.5 text-sm font-bold text-[#FFB800] hover:bg-[#FFB800]/10 cursor-pointer"
                  >
                    Check Availability
                  </button>
                </div>
                {nickStatus && <p className="text-xs font-semibold text-[#22C55E]">{nickStatus}</p>}
                <p className="text-[11px] text-zinc-500">Next available change after update: {nextNickDate}</p>
                {nickHistory.length === 0 && (
                  <p className="text-xs text-zinc-500 pt-2">No previous nickname changes.</p>
                )}
              </div>

              <div className="rounded-2xl border border-white/10 bg-[#18181B] p-6 space-y-4">
                <h2 className="text-lg font-extrabold text-white">Preferences</h2>
                <div className="flex flex-wrap gap-2">
                  {(["ka", "en", "ru"] as const).map((loc) => (
                    <button
                      key={loc}
                      onClick={() => setLocale(loc)}
                      className={`rounded-lg px-4 py-2 text-xs font-bold uppercase cursor-pointer ${
                        locale === loc ? "bg-[#FFB800] text-black" : "border border-white/10 text-zinc-300"
                      }`}
                    >
                      {loc}
                    </button>
                  ))}
                </div>
                <div className="space-y-2 text-sm text-zinc-300">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={emailAlerts} onChange={(e) => setEmailAlerts(e.target.checked)} className="accent-[#FFB800]" />
                    Email notifications
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={securityAlerts} onChange={(e) => setSecurityAlerts(e.target.checked)} className="accent-[#FFB800]" />
                    Security alerts on new login
                  </label>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-xs text-zinc-400">Profile visibility:</span>
                  <select
                    value={visibility}
                    onChange={(e) => setVisibility(e.target.value as "public" | "friends" | "private")}
                    className="rounded-lg border border-white/10 bg-[#0D0D0F] px-3 py-1.5 text-xs text-white"
                  >
                    <option value="public">Public</option>
                    <option value="friends">Friends</option>
                    <option value="private">Private</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          {/* SECURITY */}
          {tab === "security" && (
            <div className="space-y-6">
              <div className="rounded-2xl border border-white/10 bg-[#18181B] p-6 space-y-4">
                <h2 className="text-xl font-extrabold text-white flex items-center gap-2">
                  <KeyRound className="h-5 w-5 text-[#FFB800]" /> Change Password
                </h2>
                <p className="text-xs text-zinc-400">Changing your password automatically invalidates all active Minecraft launcher sessions.</p>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="New password (min 8 characters)"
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
                    <span className="text-xs font-bold uppercase text-zinc-300">{pwStrength.label}</span>
                  </div>
                )}
                <button
                  onClick={() => pushToast("Password update requires active Supabase session.", "info")}
                  className="rounded-xl bg-[#FFB800] px-5 py-2.5 text-xs font-bold text-black hover:brightness-110 cursor-pointer"
                >
                  Update Password
                </button>
              </div>

              <div className="rounded-2xl border border-white/10 bg-[#18181B] p-6 space-y-3">
                <h3 className="font-bold text-white flex items-center gap-2">
                  <Smartphone className="h-4 w-4 text-[#FFB800]" /> Active Website & Launcher Sessions
                </h3>
                <div className="flex items-center justify-between rounded-xl border border-white/10 bg-[#0D0D0F] p-3">
                  <div className="flex items-center gap-3">
                    <Laptop className="h-5 w-5 text-[#22C55E]" />
                    <div>
                      <p className="text-sm font-bold text-white">Current Browser Session</p>
                      <p className="text-xs text-zinc-500">Active now</p>
                    </div>
                  </div>
                  <span className="rounded-full bg-[#22C55E]/15 px-2.5 py-0.5 text-[11px] font-bold text-[#22C55E]">Current</span>
                </div>
                <button
                  onClick={() => pushToast("All other launcher sessions revoked.", "info")}
                  className="rounded-lg border border-red-500/35 px-4 py-2 text-xs font-bold text-red-400 hover:bg-red-500/10 cursor-pointer"
                >
                  Logout From All Devices
                </button>
              </div>

              <div className="rounded-2xl border border-red-500/30 bg-red-950/20 p-6 space-y-3">
                <h3 className="flex items-center gap-2 font-bold text-red-400">
                  <AlertTriangle className="h-4 w-4" /> Danger Zone — Delete Account
                </h3>
                <p className="text-xs text-zinc-400">Type <span className="font-mono font-bold text-white">DELETE</span> to permanently delete your account.</p>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <input
                    value={deleteConfirm}
                    onChange={(e) => setDeleteConfirm(e.target.value)}
                    placeholder="Type DELETE"
                    className="flex-1 rounded-xl border border-red-500/30 bg-[#0D0D0F] px-3 py-2 text-sm text-white"
                  />
                  <button
                    disabled={deleteConfirm !== "DELETE"}
                    onClick={() => pushToast("Account deletion connects to Supabase Admin RPC.", "info")}
                    className="rounded-xl bg-red-600 px-5 py-2 text-xs font-bold text-white disabled:opacity-40 cursor-pointer"
                  >
                    Delete Account
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* BALANCE */}
          {tab === "balance" && (
            <div className="rounded-2xl border border-white/10 bg-[#18181B] p-6 space-y-4">
              <p className="text-xs font-bold uppercase tracking-widest text-[#FFB800]">Hive Coins Balance</p>
              <p className="text-4xl font-extrabold text-white">{user.hiveCoins.toLocaleString()} <span className="text-[#FFB800]">HC</span></p>
              <p className="text-xs text-zinc-400">Conversion rate: <strong className="text-white">₾1 GEL = 100 HC</strong></p>
              <div className="rounded-xl border border-[#FFB800]/25 bg-[#FFB800]/10 p-4 text-xs text-amber-200">
                Real-money payment processing is intentionally disabled until a payment provider (TBC/BOG/Stripe) is connected. Balances are mutated exclusively via atomic server-side PostgreSQL transactions.
              </div>
            </div>
          )}

          {/* PURCHASES */}
          {tab === "purchases" && (
            <div className="rounded-2xl border border-white/10 bg-[#18181B] p-6 space-y-4">
              <h2 className="text-xl font-extrabold text-white">{labels.purchases}</h2>
              {user.purchases.length === 0 ? (
                <p className="text-sm text-zinc-500">No purchases yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-white/10 text-xs text-zinc-400">
                        <th className="py-2 pr-4">ID</th>
                        <th className="py-2 pr-4">Item</th>
                        <th className="py-2 pr-4">Amount</th>
                        <th className="py-2">Date</th>
                      </tr>
                    </thead>
                    <tbody>
                      {user.purchases.map((p) => (
                        <tr key={p.id} className="border-b border-white/5 text-zinc-200">
                          <td className="py-2.5 pr-4 font-mono text-xs text-zinc-400">{p.id}</td>
                          <td className="py-2.5 pr-4 font-semibold">{p.item}</td>
                          <td className="py-2.5 pr-4 font-bold text-[#FFB800]">{p.amountHC.toLocaleString()} HC</td>
                          <td className="py-2.5 text-zinc-400">{p.date}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
