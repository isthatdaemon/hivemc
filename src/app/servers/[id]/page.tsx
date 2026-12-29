"use client";

import React from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { ArrowLeft, Cpu, Download, HardDrive } from "lucide-react";
import { SERVERS, SITE_CONFIG } from "@/data/mockData";
import { useApp } from "@/context/AppContext";

export default function ServerDetailPage() {
  const params = useParams<{ id: string }>();
  const { t, locale, pushToast } = useApp();
  const srv = SERVERS.find((s) => s.id === params?.id) || SERVERS[0];

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 space-y-8">
      <Link href="/servers" className="inline-flex items-center gap-2 text-sm text-[#FFB800] hover:underline">
        <ArrowLeft className="h-4 w-4" /> {t.servers.backToServers}
      </Link>

      <div className="relative h-72 overflow-hidden rounded-3xl border border-white/10">
        <Image src={srv.image} alt={srv.name} fill className="object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0D0D0F] via-[#0D0D0F]/30 to-transparent" />
        <div className="absolute bottom-6 left-6 right-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-bold text-[#FFB800]">{srv.modpack} · {srv.version}</p>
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

      <p className="text-zinc-300 leading-relaxed">{srv.longDescription[locale]}</p>

      <div className="grid gap-6 md:grid-cols-2">
        <div className="rounded-2xl border border-white/10 bg-[#18181B] p-6 space-y-3">
          <h2 className="text-lg font-bold text-white">{t.servers.requirements}</h2>
          <p className="flex items-center gap-2 text-sm text-zinc-300"><HardDrive className="h-4 w-4 text-[#FFB800]" /> RAM: {srv.minRam} min / {srv.recRam} rec</p>
          <p className="flex items-center gap-2 text-sm text-zinc-300"><Cpu className="h-4 w-4 text-[#FFB800]" /> CPU: {srv.cpu}</p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-[#18181B] p-6">
          <h2 className="text-lg font-bold text-white mb-3">{t.servers.modList}</h2>
          <div className="flex flex-wrap gap-2">
            {srv.mods.map((m) => (
              <span key={m} className="rounded-lg border border-white/10 bg-[#0D0D0F] px-3 py-1 text-xs text-zinc-200">{m}</span>
            ))}
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-white/10 bg-[#18181B] p-6">
        <h2 className="text-lg font-bold text-white mb-4">{t.servers.installGuide}</h2>
        <ol className="space-y-2.5 list-decimal list-inside text-sm text-zinc-300">
          {srv.installSteps.map((st, idx) => (
            <li key={idx}>{st[locale]}</li>
          ))}
        </ol>
      </div>
    </div>
  );
}
