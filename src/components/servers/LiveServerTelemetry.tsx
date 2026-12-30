"use client";

import React, { useEffect, useState } from "react";
import { Wifi, Users, RefreshCw } from "lucide-react";

interface OnlinePlayer {
  name: string;
  uuid?: string;
  avatarUrl: string;
}

export interface LiveStatusData {
  id: string;
  name: string;
  online: boolean;
  status: "online" | "offline" | "maintenance";
  playersOnline: number;
  playersMax: number;
  onlinePlayers: OnlinePlayer[];
  latencyMs: number | null;
  version: string | null;
  motd: string | null;
  lastQueriedAt: string | null;
}

export default function LiveServerTelemetry({ serverId }: { serverId: string }) {
  const [status, setStatus] = useState<LiveStatusData | null>(null);
  const [loading, setLoading] = useState(true);

  const load = async (force = false) => {
    try {
      const res = await fetch(
        `/api/v1/servers/status?serverId=${encodeURIComponent(serverId)}${force ? "&force=1" : ""}`,
        { cache: "no-store" }
      );
      const json = await res.json();
      if (json?.ok && Array.isArray(json.data) && json.data[0]) {
        setStatus(json.data[0] as LiveStatusData);
      }
    } catch {
      // keep previous snapshot
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load(false);
    const id = setInterval(() => void load(false), 30_000);
    return () => clearInterval(id);
  }, [serverId]);

  if (loading && !status) return null;
  if (!status) return null;

  return (
    <div className="rounded-xl border border-white/10 bg-[#0D0D0F] p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-bold uppercase ${
              status.online
                ? "bg-emerald-500/15 text-emerald-400"
                : status.status === "maintenance"
                ? "bg-amber-500/15 text-amber-400"
                : "bg-rose-500/15 text-rose-400"
            }`}
          >
            <span className={`h-2 w-2 rounded-full ${status.online ? "bg-emerald-400 animate-pulse" : "bg-current"}`} />
            {status.online ? "Online" : status.status}
          </span>
          <span className="inline-flex items-center gap-1 font-semibold text-zinc-200">
            <Users className="h-3.5 w-3.5 text-[#FFB800]" />
            {status.playersOnline} / {status.playersMax}
          </span>
          {status.latencyMs !== null && (
            <span className="inline-flex items-center gap-1 font-mono text-zinc-400">
              <Wifi className="h-3.5 w-3.5 text-emerald-400" />
              {status.latencyMs}ms
            </span>
          )}
          {status.version && (
            <span className="rounded bg-white/5 px-1.5 py-0.5 font-mono text-[10px] text-zinc-300">
              {status.version}
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={() => void load(true)}
          title="Refresh live status"
          className="rounded-md border border-white/10 p-1 text-zinc-400 hover:border-[#FFB800] hover:text-[#FFB800] cursor-pointer"
        >
          <RefreshCw className="h-3.5 w-3.5" />
        </button>
      </div>

      {status.motd && (
        <p className="text-xs italic text-zinc-400">{status.motd}</p>
      )}

      {status.online && status.onlinePlayers.length > 0 && (
        <div>
          <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-zinc-500">
            Online Players ({status.onlinePlayers.length})
          </div>
          <div className="flex flex-wrap gap-1.5">
            {status.onlinePlayers.map((p) => (
              <div
                key={p.name}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#18181B] px-2 py-1 text-[11px] text-zinc-200"
              >
                <img
                  src={p.avatarUrl || `https://mc-heads.net/avatar/${encodeURIComponent(p.name)}/32`}
                  alt={p.name}
                  className="h-4 w-4 rounded-sm"
                  loading="lazy"
                />
                <span>{p.name}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
