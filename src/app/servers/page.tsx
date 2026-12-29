"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Server, Users, ArrowRight, Loader2, AlertTriangle } from "lucide-react";
import { useApp } from "@/context/AppContext";

export interface LiveServer {
  id: string;
  name: string;
  modpack: string;
  version: string;
  modloader: string;
  status: "online" | "offline" | "maintenance";
  playersOnline: number;
  playersMax: number;
  tps: number;
  manifestUrl: string | null;
  coverImageUrl: string | null;
  descriptionKa: string;
  descriptionEn: string;
  descriptionRu: string;
}

export default function ServersPage() {
  const { t, locale } = useApp();
  const [servers, setServers] = useState<LiveServer[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setErrorMsg(null);
      try {
        const res = await fetch("/api/v1/servers", { cache: "no-store" });
        const json = await res.json();
        if (!active) return;
        if (!res.ok || !json?.ok) {
          setErrorMsg(json?.error?.message || "Failed to load servers.");
          setServers([]);
        } else {
          setServers(Array.isArray(json.data) ? json.data : []);
        }
      } catch (err) {
        if (active) setErrorMsg(err instanceof Error ? err.message : "Failed to load servers.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  const getDesc = (s: LiveServer) =>
    locale === "ka" ? s.descriptionKa : locale === "ru" ? (s.descriptionRu || s.descriptionKa) : (s.descriptionEn || s.descriptionKa);

  const statusColor = (status: string) =>
    status === "online"
      ? "bg-emerald-500/15 text-emerald-400"
      : status === "maintenance"
      ? "bg-amber-500/15 text-amber-400"
      : "bg-rose-500/15 text-rose-400";

  return (
    <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 space-y-8">
      <div>
        <p className="text-xs font-bold tracking-widest text-[#FFB800] uppercase">{t.servers.eyebrow}</p>
        <h1 className="mt-2 text-4xl font-extrabold text-white">{t.servers.title}</h1>
        <p className="mt-2 text-zinc-400">{t.servers.subtitle}</p>
      </div>

      {loading ? (
        <div className="flex justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-[#FFB800]" />
        </div>
      ) : errorMsg ? (
        <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-8 text-center text-sm text-rose-200 space-y-2">
          <AlertTriangle className="mx-auto h-6 w-6 text-rose-400" />
          <p>{errorMsg}</p>
        </div>
      ) : servers.length === 0 ? (
        <div className="rounded-2xl border border-white/10 bg-[#18181B] p-12 text-center text-sm text-zinc-400">
          {locale === "ka"
            ? "ამჟამად ხელმისაწვდომი სერვერები არ არის."
            : locale === "ru"
            ? "Сейчас нет доступных серверов."
            : "No servers are currently visible."}
        </div>
      ) : (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {servers.map((srv) => (
            <div key={srv.id} className="overflow-hidden rounded-2xl border border-white/10 bg-[#18181B] flex flex-col">
              {srv.coverImageUrl ? (
                <img src={srv.coverImageUrl} alt={srv.name} className="h-44 w-full object-cover" />
              ) : (
                <div className="flex h-44 w-full items-center justify-center bg-[#0D0D0F] text-[#FFB800]">
                  <Server className="h-12 w-12 opacity-60" />
                </div>
              )}
              <div className="flex flex-1 flex-col p-5 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="text-xl font-bold text-white">{srv.name}</h2>
                    <p className="text-xs text-zinc-400">{srv.modpack} • {srv.modloader} {srv.version}</p>
                  </div>
                  <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${statusColor(srv.status)}`}>
                    {srv.status}
                  </span>
                </div>
                {getDesc(srv) && <p className="flex-1 text-sm text-zinc-400">{getDesc(srv)}</p>}
                <div className="flex items-center justify-between border-t border-white/10 pt-3 text-xs text-zinc-300">
                  <span className="inline-flex items-center gap-1.5">
                    <Users className="h-4 w-4 text-[#FFB800]" />
                    {srv.playersOnline} / {srv.playersMax}
                  </span>
                  <Link
                    href="/how-to-play"
                    className="inline-flex items-center gap-1 font-bold text-[#FFB800] hover:underline"
                  >
                    {locale === "ka" ? "შესვლა" : locale === "ru" ? "Как зайти" : "How to Join"}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
