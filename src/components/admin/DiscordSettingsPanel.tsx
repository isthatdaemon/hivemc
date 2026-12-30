"use client";

import React, { useEffect, useState } from "react";
import { Save, Loader2, ExternalLink, RefreshCw, AlertTriangle, CheckCircle2 } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { setDiscordInviteAction } from "@/actions/siteSettings";

export default function DiscordSettingsPanel() {
  const { locale, discordUrl, setDiscordUrl, pushToast } = useApp();
  const [urlInput, setUrlInput] = useState(discordUrl);
  const [saving, setSaving] = useState(false);
  const [checking, setChecking] = useState(false);
  const [status, setStatus] = useState<{
    memberCount: number | null;
    onlineCount: number | null;
    guildName: string | null;
    expired: boolean;
    error: string | null;
  } | null>(null);

  const checkLive = async () => {
    setChecking(true);
    try {
      const res = await fetch("/api/v1/stats/live", { cache: "no-store" });
      const json = await res.json();
      if (json?.ok && json.data?.discord) {
        setStatus(json.data.discord);
        if (json.data.discord.url) {
          setUrlInput(json.data.discord.url);
          setDiscordUrl(json.data.discord.url);
        }
      }
    } catch {
      // ignore
    } finally {
      setChecking(false);
    }
  };

  useEffect(() => {
    void checkLive();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const res = await setDiscordInviteAction(urlInput);
    setSaving(false);
    if (!res.ok) {
      pushToast(res.error || "Failed to update Discord invite link", "error");
      return;
    }
    if (res.url) {
      setDiscordUrl(res.url);
    }
    pushToast(
      locale === "ka"
        ? "Discord-ის მოწვევის ბმული განახლდა!"
        : "Discord invitation link updated across the website!",
      "success"
    );
    void checkLive();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-white">
            {locale === "ka" ? "Discord ინტეგრაცია" : "Discord Integration"}
          </h2>
          <p className="text-xs text-zinc-400">
            {locale === "ka"
              ? "განაახლეთ მოწვევის ბმული კოდის შეცვლის გარეშე — ცვლილება მყისიერად ვრცელდება მთელ საიტზე."
              : "Update the expiring invitation link without redeploying — changes sync instantly across the site."}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void checkLive()}
          disabled={checking}
          className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#0D0D0F] px-3 py-2 text-xs font-semibold text-zinc-200 hover:border-[#FFB800]/50 cursor-pointer"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${checking ? "animate-spin text-[#FFB800]" : ""}`} />
          {locale === "ka" ? "შემოწმება" : "Check API"}
        </button>
      </div>

      <form onSubmit={(e) => void handleSave(e)} className="rounded-xl border border-white/10 bg-[#0D0D0F] p-4 space-y-3">
        <label className="block text-xs font-semibold text-zinc-300">
          {locale === "ka" ? "ოფიციალური Discord მოწვევის ბმული" : "Official Discord Invite URL"}
        </label>
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            type="url"
            required
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            placeholder="https://discord.gg/KJqF4MDw2"
            className="flex-1 rounded-xl border border-white/10 bg-[#18181B] px-3.5 py-2.5 text-sm text-white focus:border-[#FFB800] focus:outline-none"
          />
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#FFB800] to-[#FF8A00] px-5 py-2.5 text-sm font-bold text-black hover:brightness-110 cursor-pointer disabled:opacity-60"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            {locale === "ka" ? "შენახვა" : "Save Link"}
          </button>
        </div>
        <a
          href={discordUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 text-xs text-[#8B9DFF] hover:underline"
        >
          {discordUrl} <ExternalLink className="h-3 w-3" />
        </a>
      </form>

      {status && (
        <div
          className={`rounded-xl border p-4 text-sm ${
            status.expired || status.error
              ? "border-rose-500/30 bg-rose-500/10 text-rose-200"
              : "border-[#22C55E]/30 bg-[#22C55E]/10 text-emerald-100"
          }`}
        >
          <div className="flex items-center gap-2 font-bold">
            {status.expired || status.error ? (
              <>
                <AlertTriangle className="h-4 w-4 text-rose-400" />
                {status.error || "Invitation expired or unavailable"}
              </>
            ) : (
              <>
                <CheckCircle2 className="h-4 w-4 text-[#22C55E]" />
                {status.guildName || "Discord API Connected"}
              </>
            )}
          </div>
          {!status.expired && !status.error && (
            <div className="mt-3 grid grid-cols-2 gap-3 max-w-sm">
              <div className="rounded-lg bg-[#0D0D0F]/70 p-3">
                <p className="text-[11px] text-zinc-400">{locale === "ka" ? "სულ წევრები" : "Total Members"}</p>
                <p className="text-xl font-extrabold text-[#8B9DFF]">
                  {status.memberCount !== null ? status.memberCount.toLocaleString() : "—"}
                </p>
              </div>
              <div className="rounded-lg bg-[#0D0D0F]/70 p-3">
                <p className="text-[11px] text-zinc-400">{locale === "ka" ? "ონლაინ" : "Online Now"}</p>
                <p className="text-xl font-extrabold text-[#22C55E]">
                  {status.onlineCount !== null ? status.onlineCount.toLocaleString() : "—"}
                </p>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
