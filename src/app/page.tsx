"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { motion } from "framer-motion";
import { Play, Shield, Cpu, Users, RefreshCw, Sparkles, Headphones, Download, ArrowRight, Server, Newspaper } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { useChristmas } from "@/context/ChristmasContext";
import { FestiveGifts } from "@/components/christmas/ChristmasDecorations";
import { SITE_CONFIG } from "@/data/mockData";
import AnimatedCounter from "@/components/AnimatedCounter";

interface LiveServer {
  id: string;
  name: string;
  modpack: string;
  version: string;
  modloader: string;
  status: string;
  playersOnline: number;
  playersMax: number;
  tps: number;
  coverImageUrl: string | null;
  descriptionKa: string;
  descriptionEn: string;
  descriptionRu: string;
}

interface LiveNewsArticle {
  id: string;
  slug: string;
  category: "updates" | "announcements" | "events" | "maintenance" | string;
  titleKa: string;
  titleEn: string;
  titleRu: string;
  excerptKa: string;
  excerptEn: string;
  excerptRu: string;
  imageUrl: string | null;
  publishedAt: string;
}

export default function HomePage() {
  const { t, locale, pushToast, discordUrl } = useApp();
  const { christmasEnabled } = useChristmas();

  const [servers, setServers] = useState<LiveServer[]>([]);
  const [serversLoading, setServersLoading] = useState(true);
  const [serversError, setServersError] = useState<string | null>(null);

  const [news, setNews] = useState<LiveNewsArticle[]>([]);
  const [newsLoading, setNewsLoading] = useState(true);
  const [newsError, setNewsError] = useState<string | null>(null);
  const [liveStats, setLiveStats] = useState<{
    registeredPlayers: number;
    onlinePlayers: number;
    serverCount: number;
    discord: { url: string; memberCount: number | null; onlineCount: number | null; expired: boolean; error: string | null };
  } | null>(null);

  useEffect(() => {
    let active = true;

    async function loadHomeData() {
      try {
        const [srvRes, newsRes, statsRes] = await Promise.all([
          fetch("/api/v1/servers", { cache: "no-store" }),
          fetch("/api/v1/news", { cache: "no-store" }),
          fetch("/api/v1/stats/live", { cache: "no-store" }).catch(() => null),
        ]);

        if (active) {
          if (srvRes.ok) {
            const srvJson = await srvRes.json();
            if (srvJson.ok && Array.isArray(srvJson.data)) {
              setServers(srvJson.data);
              setServersError(null);
            } else {
              setServersError(srvJson.error?.message || "Failed to load servers");
            }
          } else {
            setServersError("Failed to load servers");
          }
          setServersLoading(false);

          if (newsRes.ok) {
            const newsJson = await newsRes.json();
            if (newsJson.ok && Array.isArray(newsJson.data)) {
              setNews(newsJson.data);
              setNewsError(null);
            } else {
              setNewsError(newsJson.error?.message || "Failed to load news");
            }
          } else {
            setNewsError("Failed to load news");
          }
          setNewsLoading(false);
          if (statsRes && statsRes.ok) {
            const stJson = await statsRes.json();
            if (stJson?.ok && stJson.data) setLiveStats(stJson.data);
          }
        }
      } catch (err) {
        if (active) {
          const msg = err instanceof Error ? err.message : "Network error";
          setServersError(msg);
          setNewsError(msg);
          setServersLoading(false);
          setNewsLoading(false);
        }
      }
    }

    loadHomeData();
    return () => {
      active = false;
    };
  }, []);

  const totalOnline = serversLoading
    ? 0
    : servers.reduce((sum, s) => sum + (s.status === "online" ? s.playersOnline : 0), 0);

  const serverCount = serversLoading ? 0 : servers.length;

  const getServerDesc = (s: LiveServer) => {
    if (locale === "en") return s.descriptionEn || s.descriptionKa;
    if (locale === "ru") return s.descriptionRu || s.descriptionKa;
    return s.descriptionKa || s.descriptionEn;
  };

  const getNewsTitle = (n: LiveNewsArticle) => {
    if (locale === "en") return n.titleEn || n.titleKa;
    if (locale === "ru") return n.titleRu || n.titleKa;
    return n.titleKa || n.titleEn;
  };

  const getNewsExcerpt = (n: LiveNewsArticle) => {
    if (locale === "en") return n.excerptEn || n.excerptKa;
    if (locale === "ru") return n.excerptRu || n.excerptKa;
    return n.excerptKa || n.excerptEn;
  };

  const getCategoryLabel = (cat: string) => {
    const map = t.news as unknown as Record<string, string>;
    return map[cat] || cat;
  };

  const getStatusMeta = (status: string) => {
    if (status === "maintenance") {
      return {
        label: locale === "ka" ? "მოვლა-პატრონობა" : locale === "ru" ? "Тех. работы" : "Maintenance",
        color: "#FFB800",
        dotClass: "bg-[#FFB800]",
      };
    }
    if (status === "offline") {
      return {
        label: locale === "ka" ? "ოფლაინ" : locale === "ru" ? "Офлайн" : "Offline",
        color: "#EF4444",
        dotClass: "bg-[#EF4444]",
      };
    }
    return {
      label: t.servers.online,
      color: "#22C55E",
      dotClass: "bg-[#22C55E]",
    };
  };

  const features = [
    { key: "mods", icon: Sparkles, data: t.features.items.mods },
    { key: "performance", icon: Cpu, data: t.features.items.performance },
    { key: "community", icon: Users, data: t.features.items.community },
    { key: "updates", icon: RefreshCw, data: t.features.items.updates },
    { key: "protection", icon: Shield, data: t.features.items.protection },
    { key: "admin", icon: Headphones, data: t.features.items.admin },
  ];

  const stats: Array<{ label: string; value: React.ReactNode; sub?: string; accent: string }> = [
    {
      label: t.stats.online,
      value: <AnimatedCounter value={liveStats ? liveStats.onlinePlayers : totalOnline} />,
      accent: "#22C55E",
    },
    {
      label: t.stats.registered,
      value: <AnimatedCounter value={liveStats?.registeredPlayers ?? 0} />,
      accent: "#FFB800",
    },
    {
      label: t.stats.discord,
      value:
        liveStats?.discord.memberCount !== null && liveStats?.discord.memberCount !== undefined ? (
          <AnimatedCounter value={liveStats.discord.memberCount} />
        ) : (
          "—"
        ),
      sub:
        liveStats?.discord.onlineCount !== null && liveStats?.discord.onlineCount !== undefined
          ? `${liveStats.discord.onlineCount.toLocaleString()} ${locale === "ka" ? "ონლაინ" : "online"}`
          : undefined,
      accent: "#8B9DFF",
    },
    {
      label: t.stats.modpacks,
      value: <AnimatedCounter value={liveStats ? liveStats.serverCount : serverCount} />,
      accent: "#FF8A00",
    },
  ];

  const emptyServersText =
    locale === "ka"
      ? "ამჟამად ხილული სერვერები არ არის."
      : locale === "ru"
        ? "В настоящее время нет доступных серверов."
        : "No servers are currently visible.";

  const emptyNewsText =
    locale === "ka"
      ? "ამჟამად გამოქვეყნებული სიახლეები არ არის."
      : locale === "ru"
        ? "Опубликованных новостей пока нет."
        : "No published news articles yet.";

  return (
    <div className="honeycomb-bg">
      {/* Hero */}
      <section className="relative overflow-hidden border-b border-white/10">
        <div className="absolute inset-0">
          <Image src="/images/hero-bg.jpg" alt="Hive Modded MC World" fill className="object-cover opacity-35" priority />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0D0D0F] via-[#0D0D0F]/70 to-[#0D0D0F]/45" />
        </div>

        <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-4 py-16 sm:px-6 lg:grid-cols-12 lg:py-24">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-6 lg:col-span-7"
          >
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-2 rounded-full border border-[#22C55E]/40 bg-[#22C55E]/10 px-3 py-1 text-xs font-semibold text-[#22C55E]">
                <span className="h-2 w-2 rounded-full bg-[#22C55E] animate-pulse" />
                {t.hero.badge} · {liveStats ? liveStats.onlinePlayers : totalOnline} {t.hero.playersOnline}
              </span>
              <span className="rounded-full border border-[#FFB800]/30 bg-[#FFB800]/10 px-3 py-1 text-xs font-medium text-[#FFB800]">
                {t.hero.version}
              </span>
            </div>

            <div className="space-y-3">
              <p className="text-xs font-bold tracking-widest text-[#FFB800] uppercase" style={{ fontFamily: "var(--font-press-start), monospace" }}>
                HIVE MODDED MC
              </p>
              <h1 className="text-4xl font-extrabold leading-tight tracking-tight text-white sm:text-5xl lg:text-6xl">
                {t.hero.title}
              </h1>
              <p className="max-w-2xl text-base leading-relaxed text-zinc-300 sm:text-lg">
                {t.hero.subtitle}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <a
                href="/how-to-play"
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#FFB800] to-[#FF8A00] px-6 py-3.5 text-sm font-bold text-black gold-glow hover:brightness-110"
              >
                <Play className="h-4 w-4 fill-black" />
                {t.hero.startPlaying}
              </a>
              <button
                onClick={() => pushToast(`HiveModdedMC-Launcher.exe (${SITE_CONFIG.launcherVersion})`, "info")}
                className="inline-flex items-center gap-2 rounded-xl border border-[#FFB800]/40 bg-[#18181B] px-5 py-3.5 text-sm font-semibold text-[#FFB800] hover:bg-[#FFB800]/10 cursor-pointer"
              >
                <Download className="h-4 w-4" />
                {t.hero.downloadLauncher}
              </button>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.92 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.6 }}
            className="hidden lg:flex lg:col-span-5 justify-center"
          >
            <motion.div
              animate={{ y: [0, -10, 0] }}
              transition={{ duration: 4.5, repeat: Infinity, ease: "easeInOut" }}
              className="relative"
            >
              <div className="pointer-events-none absolute inset-4 rounded-full bg-[#FFB800]/20 blur-3xl" />
              <Image
                src="/images/bee-hero.png"
                alt="Hive Modded MC Mascot"
                width={420}
                height={446}
                className="relative h-auto w-[340px] xl:w-[400px] bg-transparent object-contain drop-shadow-[0_18px_36px_rgba(255,184,0,0.32)]"
                priority
              />
            </motion.div>
          </motion.div>
        </div>
      </section>

      {/* Stats */}
      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {stats.map((s) => (
            <div key={s.label} className="rounded-2xl border border-white/10 bg-[#18181B] p-5 text-center">
              <p className="text-2xl font-extrabold sm:text-3xl" style={{ color: s.accent }}>
                {s.value}
              </p>
              <p className="mt-1 text-xs text-zinc-400">{s.label}</p>
              {s.sub && <p className="mt-0.5 text-[11px] font-semibold text-[#22C55E]">{s.sub}</p>}
            </div>
          ))}
        </div>
      </section>

      {/* Features */}
      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <div className="mb-10 text-center">
          <p className="text-xs font-bold tracking-widest text-[#FFB800] uppercase">{t.features.eyebrow}</p>
          <h2 className="mt-2 text-3xl font-bold text-white sm:text-4xl">{t.features.title}</h2>
          <p className="mt-2 text-zinc-400">{t.features.subtitle}</p>
        </div>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((f) => {
            const Icon = f.icon;
            return (
              <div key={f.key} className="rounded-2xl border border-white/10 bg-[#18181B] p-6 transition hover:-translate-y-1 hover:border-[#FFB800]/40">
                <div className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-xl bg-[#FFB800]/15 text-[#FFB800]">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="text-lg font-bold text-white">{f.data.title}</h3>
                <p className="mt-2 text-sm text-zinc-400 leading-relaxed">{f.data.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Servers (Live from Supabase) */}
      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-bold tracking-widest text-[#FFB800] uppercase">{t.servers.eyebrow}</p>
            <h2 className="mt-2 text-3xl font-bold text-white">{t.servers.title}</h2>
          </div>
          <Link href="/servers" className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#FFB800] hover:underline">
            {t.servers.details} <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {serversLoading ? (
          <div className="grid gap-6 md:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-80 animate-pulse rounded-2xl border border-white/10 bg-[#18181B]" />
            ))}
          </div>
        ) : serversError ? (
          <div className="rounded-2xl border border-red-500/30 bg-red-500/10 p-6 text-center text-sm text-red-300">
            {serversError}
          </div>
        ) : servers.length === 0 ? (
          <div className="rounded-2xl border border-white/10 bg-[#18181B] p-10 text-center text-sm text-zinc-400">
            <Server className="mx-auto mb-2 h-6 w-6 text-zinc-500" />
            {emptyServersText}
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-3">
            {servers.map((srv) => {
              const pct = srv.playersMax > 0 ? Math.min(100, Math.round((srv.playersOnline / srv.playersMax) * 100)) : 0;
              const statusMeta = getStatusMeta(srv.status);
              return (
                <div key={srv.id} className="overflow-hidden rounded-2xl border border-white/10 bg-[#18181B] flex flex-col">
                  <div className="relative h-48 bg-gradient-to-br from-[#27272A] to-[#121215]">
                    {srv.coverImageUrl ? (
                      <img src={srv.coverImageUrl} alt={srv.name} className="h-full w-full object-cover" />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center">
                        <Server className="h-10 w-10 text-[#FFB800]/40" />
                      </div>
                    )}
                    <span
                      className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-black/75 px-2.5 py-1 text-xs font-semibold"
                      style={{ color: statusMeta.color }}
                    >
                      <span className={`h-2 w-2 rounded-full ${statusMeta.dotClass}`} />
                      {statusMeta.label}
                    </span>
                  </div>
                  <div className="flex flex-1 flex-col p-5">
                    <p className="text-xs font-semibold text-[#FFB800]">
                      {srv.version} · {srv.modloader}
                    </p>
                    <h3 className="mt-1 text-xl font-bold text-white">{srv.name}</h3>
                    <p className="mt-2 flex-1 text-sm text-zinc-400">{getServerDesc(srv)}</p>
                    <div className="mt-4">
                      <div className="mb-1 flex justify-between text-xs text-zinc-400">
                        <span>{srv.playersOnline} / {srv.playersMax} {t.servers.players}</span>
                        <span>{pct}%</span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-white/10">
                        <div className="h-full rounded-full bg-gradient-to-r from-[#FFB800] to-[#FF8A00]" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                    <div className="mt-5 flex gap-2">
                      <Link href={`/servers/${srv.id}`} className="flex-1 rounded-xl border border-white/15 py-2.5 text-center text-sm font-semibold text-white hover:border-[#FFB800]/50">
                        {t.servers.details}
                      </Link>
                      <button
                        onClick={() => pushToast(`HiveModdedMC-Launcher.exe (${SITE_CONFIG.launcherVersion})`, "info")}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#FFB800] py-2.5 text-sm font-bold text-black hover:brightness-110 cursor-pointer"
                      >
                        <Download className="h-3.5 w-3.5" />
                        {t.servers.play}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Latest News (Live from Supabase) */}
      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <div className="mb-8 flex items-end justify-between">
          <div>
            <p className="text-xs font-bold tracking-widest text-[#FFB800] uppercase">{t.news.eyebrow}</p>
            <h2 className="mt-2 text-3xl font-bold text-white">{t.news.title}</h2>
          </div>
          <Link href="/news" className="text-sm font-semibold text-[#FFB800] hover:underline">
            {t.news.all} →
          </Link>
        </div>

        {newsLoading ? (
          <div className="grid gap-6 md:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-72 animate-pulse rounded-2xl border border-white/10 bg-[#18181B]" />
            ))}
          </div>
        ) : newsError ? (
          <div className="rounded-2xl border border-red-500/30 bg-red-500/10 p-6 text-center text-sm text-red-300">
            {newsError}
          </div>
        ) : news.length === 0 ? (
          <div className="rounded-2xl border border-white/10 bg-[#18181B] p-10 text-center text-sm text-zinc-400">
            <Newspaper className="mx-auto mb-2 h-6 w-6 text-zinc-500" />
            {emptyNewsText}
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-3">
            {news.slice(0, 3).map((article) => (
              <Link key={article.slug} href={`/news/${article.slug}`} className="group overflow-hidden rounded-2xl border border-white/10 bg-[#18181B] flex flex-col">
                <div className="relative h-44 bg-gradient-to-br from-[#27272A] to-[#121215]">
                  {article.imageUrl ? (
                    <img
                      src={article.imageUrl}
                      alt={getNewsTitle(article)}
                      className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center">
                      <Newspaper className="h-10 w-10 text-[#FFB800]/35" />
                    </div>
                  )}
                </div>
                <div className="flex flex-1 flex-col p-5">
                  <div className="mb-2 flex items-center justify-between text-xs text-zinc-400">
                    <span className="rounded bg-[#FFB800]/15 px-2 py-0.5 font-semibold text-[#FFB800]">
                      {getCategoryLabel(article.category)}
                    </span>
                    <span>{new Date(article.publishedAt).toISOString().slice(0, 10)}</span>
                  </div>
                  <h3 className="font-bold text-white group-hover:text-[#FFB800]">{getNewsTitle(article)}</h3>
                  <p className="mt-1.5 text-sm text-zinc-400 line-clamp-3">{getNewsExcerpt(article)}</p>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Discord CTA */}
      <section className="mx-auto max-w-6xl px-4 pb-20 pt-8 sm:px-6">
        <div className="relative overflow-hidden rounded-3xl border border-[#5865F2]/30 bg-[#18181B]">
          <Image src="/images/discord-banner.jpg" alt="Discord Community" fill className="object-cover opacity-35" />
          {christmasEnabled && (
            <FestiveGifts className="pointer-events-none absolute -bottom-2 right-2 z-20 hidden sm:block h-24 w-auto opacity-95" />
          )}
          <div className="relative z-10 flex flex-col items-start justify-between gap-6 bg-gradient-to-r from-[#0D0D0F]/90 via-[#0D0D0F]/75 to-transparent p-8 sm:p-12 md:flex-row md:items-center">
            <div className="max-w-xl">
              <h2 className="text-3xl font-bold text-white">{t.discord.title}</h2>
              <p className="mt-2 text-zinc-300">{t.discord.subtitle}</p>
            </div>
            <div className="flex items-center gap-4">
              <Image
                src="/images/bee-fly.png"
                alt="Flying Hive Bee"
                width={175}
                height={116}
                className="hidden sm:block h-28 w-auto object-contain drop-shadow-[0_10px_22px_rgba(255,184,0,0.28)]"
              />
              <a
                href={discordUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-xl bg-[#5865F2] px-7 py-3.5 text-sm font-bold text-white shadow-lg hover:brightness-110 whitespace-nowrap"
              >
                {t.discord.btn}
              </a>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
