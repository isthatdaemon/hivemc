"use client";

import React, { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Cpu, Download, Server, Users, Activity } from "lucide-react";
import { SITE_CONFIG } from "@/data/mockData";
import { useApp } from "@/context/AppContext";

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
  manifestUrl: string | null;
  coverImageUrl: string | null;
  descriptionKa: string;
  descriptionEn: string;
  descriptionRu: string;
}

export default function ServerDetailPage() {
  const params = useParams<{ id: string }>();
  const { t, locale, pushToast } = useApp();
  const [srv, setSrv] = useState<LiveServer | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const res = await fetch("/api/v1/servers", { cache: "no-store" });
        const json = await res.json();
        if (!active) return;
        if (!res.ok || !json.ok || !Array.isArray(json.data)) {
          setError(json.error?.message || "Failed to load server");
          setLoading(false);
          return;
        }
        const found = json.data.find((s: LiveServer) => s.id === params?.id) || null;
        setSrv(found);
        setLoading(false);
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : "Network error");
          setLoading(false);
        }
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [params?.id]);

  const getDesc = (s: LiveServer) => {
    if (locale === "en") return s.descriptionEn || s.descriptionKa;
    if (locale === "ru") return s.descriptionRu || s.descriptionKa;
    return s.descriptionKa || s.descriptionEn;
  };

  const getStatusLabel = (status: string) => {
    if (status === "maintenance") {
      return locale === "ka" ? "მოვლა-პატრონობა" : locale === "ru" ? "Тех. работы" : "Maintenance";
    }
    if (status === "offline") {
      return locale === "ka" ? "ოფლაინ" : locale === "ru" ? "Офлайн" : "Offline";
    }
    return t.servers.online;
  };

  const getStatusColor = (status: string) => {
    if (status === "maintenance") return "#FFB800";
    if (status === "offline") return "#EF4444";
    return "#22C55E";
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 space-y-6">
        <div className="h-5 w-32 animate-pulse rounded bg-white/10" />
        <div className="h-72 animate-pulse rounded-3xl border border-white/10 bg-[#18181B]" />
        <div className="h-24 animate-pulse rounded-2xl border border-white/10 bg-[#18181B]" />
      </div>
    );
  }

  if (error || !srv) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-16 sm:px-6 text-center space-y-4">
        <Server className="mx-auto h-10 w-10 text-zinc-500" />
        <h1 className="text-2xl font-bold text-white">
          {error
            ? error
            : locale === "ka"
              ? "სერვერი ვერ მოიძებნა"
              : locale === "ru"
                ? "Сервер не найден"
                : "Server not found"}
        </h1>
        <Link href="/servers" className="inline-flex items-center gap-2 text-sm font-semibold text-[#FFB800] hover:underline">
          <ArrowLeft className="h-4 w-4" /> {t.servers.backToServers}
        </Link>
      </div>
    );
  }

  const pct = srv.playersMax > 0 ? Math.min(100, Math.round((srv.playersOnline / srv.playersMax) * 100)) : 0;

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 space-y-8">
      <Link href="/servers" className="inline-flex items-center gap-2 text-sm text-[#FFB800] hover:underline">
        <ArrowLeft className="h-4 w-4" /> {t.servers.backToServers}
      </Link>

      <div className="relative h-72 overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-[#27272A] to-[#121215]">
        {srv.coverImageUrl ? (
          <img src={srv.coverImageUrl} alt={srv.name} className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full w-full items-center justify-center">
            <Server className="h-16 w-16 text-[#FFB800]/35" />
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#0D0D0F] via-[#0D0D0F]/35 to-transparent" />
        <div className="absolute bottom-6 left-6 right-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <span
              className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-black/75 px-2.5 py-1 text-xs font-semibold"
              style={{ color: getStatusColor(srv.status) }}
            >
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: getStatusColor(srv.status) }} />
              {getStatusLabel(srv.status)}
            </span>
            <p className="text-xs font-bold text-[#FFB800]">
              {srv.modpack} · {srv.version} · {srv.modloader}
            </p>
            <h1 className="text-3xl font-extrabold text-white sm:text-4xl">{srv.name}</h1>
          </div>
          <button
            onClick={() => pushToast(`HiveModdedMC-Launcher.exe (${SITE_CONFIG.launcherVersion})`, "info")}
            className="inline-flex items-center gap-2 rounded-xl bg-[#FFB800] px-5 py-2.5 text-sm font-bold text-black hover:brightness-110 cursor-pointer"
          >
            <Download className="h-4 w-4" /> {t.hero.downloadLauncher}
          </button>
        </div>
      </div>

      {getDesc(srv) && <p className="text-zinc-300 leading-relaxed">{getDesc(srv)}</p>}

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-white/10 bg-[#18181B] p-5 space-y-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-zinc-400">
            <Users className="h-4 w-4 text-[#FFB800]" />
            {t.servers.players}
          </div>
          <p className="text-2xl font-extrabold text-white">
            {srv.playersOnline} <span className="text-sm font-medium text-zinc-400">/ {srv.playersMax}</span>
          </p>
          <div className="h-2 overflow-hidden rounded-full bg-white/10">
            <div className="h-full rounded-full bg-gradient-to-r from-[#FFB800] to-[#FF8A00]" style={{ width: `${pct}%` }} />
          </div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#18181B] p-5 space-y-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-zinc-400">
            <Activity className="h-4 w-4 text-[#22C55E]" />
            TPS
          </div>
          <p className="text-2xl font-extrabold text-white">{srv.tps.toFixed(1)}</p>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#18181B] p-5 space-y-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-zinc-400">
            <Cpu className="h-4 w-4 text-[#FFB800]" />
            {locale === "ka" ? "მოდლოადერი" : locale === "ru" ? "Модлоадер" : "Modloader"}
          </div>
          <p className="text-2xl font-extrabold text-white">{srv.modloader}</p>
        </div>
      </div>

      <div className="rounded-2xl border border-white/10 bg-[#18181B] p-6 space-y-3">
        <h2 className="text-lg font-bold text-white">{t.servers.installGuide}</h2>
        <p className="text-sm text-zinc-300">
          {locale === "ka"
            ? "ჩამოტვირთეთ Hive Modded MC ლაუნჩერი, აირჩიეთ ეს სერვერი და დააჭირეთ თამაშის ღილაკს."
            : locale === "ru"
              ? "Скачайте лаунчер Hive Modded MC, выберите этот сервер и нажмите «Играть»."
              : "Download the Hive Modded MC launcher, select this server, and click Play."}
        </p>
        <Link href="/how-to-play" className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#FFB800] hover:underline">
          {t.hero.startPlaying} →
        </Link>
      </div>
    </div>
  );
}
