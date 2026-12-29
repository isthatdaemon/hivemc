"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";
import { Download } from "lucide-react";
import { SERVERS, SITE_CONFIG } from "@/data/mockData";
import { useApp } from "@/context/AppContext";

export default function ServersPage() {
  const { t, locale, pushToast } = useApp();

  return (
    <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
      <div className="mb-10">
        <p className="text-xs font-bold tracking-widest text-[#FFB800] uppercase">{t.servers.eyebrow}</p>
        <h1 className="mt-2 text-4xl font-extrabold text-white">{t.servers.title}</h1>
        <p className="mt-2 text-zinc-400">{t.servers.subtitle}</p>
      </div>
      <div className="grid gap-8 md:grid-cols-3">
        {SERVERS.map((srv) => {
          const pct = Math.round((srv.playersOnline / srv.playersMax) * 100);
          return (
            <div key={srv.id} className="overflow-hidden rounded-2xl border border-white/10 bg-[#18181B]">
              <div className="relative h-52">
                <Image src={srv.image} alt={srv.name} fill className="object-cover" />
              </div>
              <div className="p-6 space-y-3">
                <p className="text-xs font-semibold text-[#FFB800]">{srv.modpack} · {srv.version}</p>
                <h2 className="text-2xl font-bold text-white">{srv.name}</h2>
                <p className="text-sm text-zinc-400">{srv.description[locale]}</p>
                <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                  <div className="h-full bg-[#FFB800]" style={{ width: `${pct}%` }} />
                </div>
                <p className="text-xs text-zinc-400">{srv.playersOnline}/{srv.playersMax} · TPS {srv.tps}</p>
                <div className="flex gap-2 pt-2">
                  <Link href={`/servers/${srv.id}`} className="flex-1 rounded-xl border border-white/15 py-2.5 text-center text-sm font-semibold text-white">
                    {t.servers.details}
                  </Link>
                  <button
                    onClick={() => pushToast(`HiveModdedMC-Launcher.exe (${SITE_CONFIG.launcherVersion})`, "info")}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#FFB800] py-2.5 text-sm font-bold text-black cursor-pointer"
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
    </div>
  );
}
