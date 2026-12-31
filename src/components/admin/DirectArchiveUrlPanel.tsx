"use client";

import { useState, useEffect } from "react";
import { Link2, Save, Loader2, CheckCircle2, AlertTriangle, Trash2, ExternalLink } from "lucide-react";
import { saveDirectArchiveUrlAction } from "@/actions/modpacks";

export default function DirectArchiveUrlPanel({
  serverId,
  initialArchiveUrl,
  initialVersion,
  onSaved,
}: {
  serverId: string;
  initialArchiveUrl?: string | null;
  initialVersion?: string | null;
  onSaved?: (data: { archiveUrl: string | null; version: string }) => void;
}) {
  const [archiveUrl, setArchiveUrl] = useState(initialArchiveUrl || "");
  const [version, setVersion] = useState(initialVersion || "");
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  useEffect(() => {
    setArchiveUrl(initialArchiveUrl || "");
    setVersion(initialVersion || "");
  }, [serverId, initialArchiveUrl, initialVersion]);

  const handleSave = async (urlOverride?: string) => {
    const targetUrl = urlOverride !== undefined ? urlOverride : archiveUrl.trim();
    setSaving(true);
    setStatus(null);
    try {
      const res = await saveDirectArchiveUrlAction({
        serverId,
        archiveUrl: targetUrl,
        version: version.trim() || undefined,
      });
      if (!res.ok) {
        setStatus({ kind: "err", text: res.message || "Failed to save ZIP URL." });
        return;
      }
      setArchiveUrl(res.data?.archiveUrl || "");
      setVersion(res.data?.version || "");
      setStatus({
        kind: "ok",
        text: res.data?.archiveUrl
          ? `Saved! Launcher will download & extract this ZIP (v${res.data.version}).`
          : "Direct ZIP URL removed.",
      });
      if (res.data) onSaved?.(res.data);
    } catch (err) {
      setStatus({ kind: "err", text: err instanceof Error ? err.message : "Failed to save ZIP URL." });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-3 rounded-xl border border-amber-500/25 bg-[#121216] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h4 className="text-sm font-semibold text-white">Direct Modpack ZIP URL</h4>
          <p className="text-xs text-zinc-400">
            Host your modpack <code className="text-amber-300">.zip</code> on your own website (or any direct HTTPS link) and paste the URL here. The launcher downloads, extracts, and updates it automatically.
          </p>
        </div>
        {archiveUrl && (
          <a
            href={archiveUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] text-zinc-300 hover:bg-white/10 hover:text-white"
          >
            Test Link <ExternalLink className="h-3 w-3" />
          </a>
        )}
      </div>

      <div className="grid gap-2 sm:grid-cols-[1fr_140px]">
        <div className="relative">
          <Link2 className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-zinc-500" />
          <input
            type="url"
            value={archiveUrl}
            onChange={(e) => setArchiveUrl(e.target.value)}
            placeholder="https://your-site.com/modpacks/server-pack.zip"
            className="w-full rounded-lg border border-white/10 bg-black/40 py-2 pl-9 pr-3 text-xs text-white placeholder:text-zinc-500 focus:border-amber-500/50 focus:outline-none"
          />
        </div>
        <input
          type="text"
          value={version}
          onChange={(e) => setVersion(e.target.value)}
          placeholder="Version (e.g. 1.0.0)"
          className="w-full rounded-lg border border-white/10 bg-black/40 px-3 py-2 text-xs text-white placeholder:text-zinc-500 focus:border-amber-500/50 focus:outline-none"
        />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={saving || !archiveUrl.trim()}
          onClick={() => void handleSave()}
          className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3.5 py-2 text-xs font-semibold text-black hover:bg-amber-400 disabled:opacity-50"
        >
          {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
          Save Modpack ZIP URL
        </button>

        {archiveUrl && (
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave("")}
            className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300 hover:bg-red-500/20 disabled:opacity-50"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Remove URL
          </button>
        )}
      </div>

      {status && (
        <div
          className={`flex items-start gap-2 rounded-lg border p-2.5 text-xs ${
            status.kind === "ok"
              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-200"
              : "border-red-500/30 bg-red-500/10 text-red-200"
          }`}
        >
          {status.kind === "ok" ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          ) : (
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          )}
          <span>{status.text}</span>
        </div>
      )}
    </div>
  );
}
