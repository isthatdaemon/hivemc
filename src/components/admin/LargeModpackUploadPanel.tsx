"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import {
  CloudUpload,
  Link2,
  Loader2,
  Pause,
  Play,
  XCircle,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
} from "lucide-react";

interface ModpackJob {
  id: string;
  server_id: string;
  source_type: "upload" | "external_url";
  file_name: string | null;
  source_url: string | null;
  status: string;
  progress_percent: number;
  stage_message: string | null;
  files_total: number;
  files_done: number;
  bytes_total: number;
  bytes_done: number;
  error_message: string | null;
  created_at: string;
}

interface StorageInfo {
  configured: boolean;
  provider: string | null;
  bucket: string | null;
  publicBaseUrl: string | null;
}

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const idx = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  return `${(bytes / Math.pow(1024, idx)).toFixed(idx >= 2 ? 2 : 0)} ${units[idx]}`;
}

export default function LargeModpackUploadPanel({
  serverId,
  targetVersion,
  replaceExisting,
  onCompleted,
}: {
  serverId: string;
  targetVersion?: string;
  replaceExisting?: boolean;
  onCompleted?: () => void;
}) {
  const [storage, setStorage] = useState<StorageInfo | null>(null);
  const [jobs, setJobs] = useState<ModpackJob[]>([]);
  const [externalUrl, setExternalUrl] = useState("");
  const [submittingUrl, setSubmittingUrl] = useState(false);

  const [uploading, setUploading] = useState(false);
  const [paused, setPaused] = useState(false);
  const [uploadPct, setUploadPct] = useState(0);
  const [uploadStatusText, setUploadStatusText] = useState("");
  const [uploadError, setUploadError] = useState<string | null>(null);

  const pausedRef = useRef(false);
  const abortedRef = useRef(false);
  const activeUploadRef = useRef<{ jobId: string; key: string; uploadId?: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const lastCompletedIdRef = useRef<string | null>(null);

  const loadJobs = useCallback(async () => {
    try {
      const res = await fetch(`/api/v1/admin/modpacks/jobs?serverId=${encodeURIComponent(serverId)}`, {
        cache: "no-store",
      });
      if (!res.ok) return;
      const data = (await res.json()) as { storage: StorageInfo; jobs: ModpackJob[] };
      setStorage(data.storage);
      setJobs(data.jobs || []);

      const latestDone = (data.jobs || []).find((j) => j.status === "completed");
      if (latestDone && lastCompletedIdRef.current && latestDone.id !== lastCompletedIdRef.current) {
        onCompleted?.();
      }
      if (latestDone && !lastCompletedIdRef.current) {
        lastCompletedIdRef.current = latestDone.id;
      }
    } catch {
      // ignore transient network failure during polling
    }
  }, [serverId, onCompleted]);

  useEffect(() => {
    void loadJobs();
    const timer = setInterval(() => void loadJobs(), 3500);
    return () => clearInterval(timer);
  }, [loadJobs]);

  const handleAbortUpload = async () => {
    abortedRef.current = true;
    pausedRef.current = false;
    setPaused(false);
    const active = activeUploadRef.current;
    if (active) {
      await fetch("/api/v1/admin/modpacks/multipart/abort", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(active),
      }).catch(() => {});
    }
    setUploading(false);
    setUploadStatusText("Upload cancelled.");
    activeUploadRef.current = null;
    void loadJobs();
  };

  const handleTogglePause = () => {
    pausedRef.current = !pausedRef.current;
    setPaused(pausedRef.current);
    setUploadStatusText(pausedRef.current ? "Paused — click Resume to continue." : "Resuming upload...");
  };

  const waitWhilePaused = async () => {
    while (pausedRef.current && !abortedRef.current) {
      await new Promise((r) => setTimeout(r, 250));
    }
  };

  const handleMultipartFile = async (file: File) => {
    setUploadError(null);
    setUploadPct(0);
    setUploading(true);
    setPaused(false);
    pausedRef.current = false;
    abortedRef.current = false;
    setUploadStatusText(`Initializing direct upload for ${file.name} (${formatBytes(file.size)})...`);

    try {
      const startRes = await fetch("/api/v1/admin/modpacks/multipart/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          serverId,
          fileName: file.name,
          fileSize: file.size,
          targetVersion: targetVersion?.trim() || undefined,
          replaceExisting: Boolean(replaceExisting),
        }),
      });
      const startData = await startRes.json();
      if (!startRes.ok) {
        throw new Error(startData.error || "Could not start direct upload.");
      }

      activeUploadRef.current = {
        jobId: startData.jobId,
        key: startData.key,
        uploadId: startData.uploadId,
      };

      if (startData.mode === "single") {
        setUploadStatusText("Uploading ZIP directly to storage...");
        const putRes = await fetch(startData.uploadUrl, {
          method: "PUT",
          body: file,
          headers: { "Content-Type": "application/zip" },
        });
        if (!putRes.ok) throw new Error(`Direct upload failed (HTTP ${putRes.status}). Check bucket CORS policy.`);

        const completeRes = await fetch("/api/v1/admin/modpacks/multipart/complete", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ jobId: startData.jobId, key: startData.key, mode: "single" }),
        });
        const compData = await completeRes.json();
        if (!completeRes.ok) throw new Error(compData.error || "Failed to enqueue worker job.");
      } else {
        const partSize: number = startData.partSize;
        const totalParts: number = startData.totalParts;
        const completedParts: Array<{ partNumber: number; etag: string }> = [];
        let uploadedBytes = 0;

        // Upload in batches of 3 concurrent parts with automatic retry
        const CONCURRENCY = 3;
        let nextPart = 1;

        const uploadPartWithRetry = async (partNumber: number): Promise<{ partNumber: number; etag: string }> => {
          const startByte = (partNumber - 1) * partSize;
          const endByte = Math.min(file.size, startByte + partSize);
          const blob = file.slice(startByte, endByte);

          for (let attempt = 1; attempt <= 3; attempt++) {
            await waitWhilePaused();
            if (abortedRef.current) throw new Error("Upload cancelled.");

            const signRes = await fetch("/api/v1/admin/modpacks/multipart/part-url", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                key: startData.key,
                uploadId: startData.uploadId,
                partNumbers: [partNumber],
              }),
            });
            const signData = await signRes.json();
            if (!signRes.ok || !signData.urls?.[0]?.url) {
              throw new Error(signData.error || `Failed to sign part ${partNumber}.`);
            }

            const putRes = await fetch(signData.urls[0].url, {
              method: "PUT",
              body: blob,
            });
            if (putRes.ok) {
              const etag = putRes.headers.get("ETag") || putRes.headers.get("etag") || "";
              if (!etag) {
                throw new Error(
                  "Bucket CORS is missing ExposeHeaders: ['ETag']. Add it in R2/B2 CORS settings."
                );
              }
              uploadedBytes += blob.size;
              const pct = Math.min(99, Math.round((uploadedBytes / file.size) * 100));
              setUploadPct(pct);
              setUploadStatusText(
                `Uploaded part ${completedParts.length + 1}/${totalParts} (${formatBytes(uploadedBytes)} / ${formatBytes(file.size)})`
              );
              return { partNumber, etag };
            }

            if (attempt === 3) {
              throw new Error(`Part ${partNumber} failed (HTTP ${putRes.status}).`);
            }
            await new Promise((r) => setTimeout(r, 800 * attempt));
          }
          throw new Error(`Part ${partNumber} failed.`);
        };

        const workers = Array.from({ length: Math.min(CONCURRENCY, totalParts) }, async () => {
          while (!abortedRef.current) {
            const p = nextPart++;
            if (p > totalParts) break;
            const res = await uploadPartWithRetry(p);
            completedParts.push(res);
          }
        });
        await Promise.all(workers);

        if (abortedRef.current) return;

        setUploadStatusText("Finalizing multipart upload & queuing background worker...");
        const completeRes = await fetch("/api/v1/admin/modpacks/multipart/complete", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            jobId: startData.jobId,
            key: startData.key,
            uploadId: startData.uploadId,
            mode: "multipart",
            parts: completedParts,
          }),
        });
        const compData = await completeRes.json();
        if (!completeRes.ok) throw new Error(compData.error || "Failed to finalize multipart upload.");
      }

      setUploadPct(100);
      setUploadStatusText("Upload complete! Background worker is extracting & generating manifest.json.");
      activeUploadRef.current = null;
      void loadJobs();
    } catch (err) {
      if (!abortedRef.current) {
        setUploadError(err instanceof Error ? err.message : "Upload failed.");
      }
    } finally {
      setUploading(false);
    }
  };

  const handleQueueExternalUrl = async () => {
    const clean = externalUrl.trim();
    if (!clean) return;
    setSubmittingUrl(true);
    setUploadError(null);
    try {
      const res = await fetch("/api/v1/admin/modpacks/jobs/from-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          serverId,
          url: clean,
          targetVersion: targetVersion?.trim() || undefined,
          replaceExisting: Boolean(replaceExisting),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to queue URL import.");
      setExternalUrl("");
      void loadJobs();
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Failed to queue URL import.");
    } finally {
      setSubmittingUrl(false);
    }
  };

  return (
    <div className="space-y-4 rounded-xl border border-amber-500/25 bg-[#121216] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h4 className="text-sm font-semibold text-white">
            Large Modpack Direct Upload &amp; Background Worker (Zero Vercel Limits)
          </h4>
          <p className="text-xs text-zinc-400">
            Uploads multi-GB ZIPs directly to Cloudflare R2 / Backblaze B2 using multipart uploads, then extracts &amp; hashes in your background worker.
          </p>
        </div>
        <span
          className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
            storage?.configured
              ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
              : "bg-amber-500/15 text-amber-300 border border-amber-500/30"
          }`}
        >
          {storage?.configured ? `${(storage.provider || "S3").toUpperCase()} Connected` : "R2/B2 Not Configured"}
        </span>
      </div>

      {/* Direct Multipart Upload */}
      <div className="flex flex-wrap items-center gap-2">
        <input
          ref={fileInputRef}
          type="file"
          accept=".zip,application/zip"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void handleMultipartFile(file);
            e.target.value = "";
          }}
        />
        <button
          type="button"
          disabled={uploading || !storage?.configured}
          onClick={() => fileInputRef.current?.click()}
          className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-3.5 py-2 text-xs font-semibold text-black hover:bg-amber-400 disabled:opacity-50"
        >
          {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CloudUpload className="h-3.5 w-3.5" />}
          Upload Multi-GB ZIP (Direct Multipart)
        </button>

        {uploading && (
          <>
            <button
              type="button"
              onClick={handleTogglePause}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-xs text-white hover:bg-white/10"
            >
              {paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
              {paused ? "Resume" : "Pause"}
            </button>
            <button
              type="button"
              onClick={() => void handleAbortUpload()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300 hover:bg-red-500/20"
            >
              <XCircle className="h-3.5 w-3.5" />
              Cancel
            </button>
          </>
        )}
      </div>

      {uploading && (
        <div className="space-y-1.5">
          <div className="flex justify-between text-xs text-zinc-300">
            <span>{uploadStatusText}</span>
            <span>{uploadPct}%</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
            <div className="h-full bg-amber-500 transition-all" style={{ width: `${uploadPct}%` }} />
          </div>
        </div>
      )}

      {/* External Direct URL Import */}
      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <Link2 className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-zinc-500" />
          <input
            type="url"
            value={externalUrl}
            onChange={(e) => setExternalUrl(e.target.value)}
            placeholder="Or paste direct modpack ZIP URL (https://...)"
            className="w-full rounded-lg border border-white/10 bg-black/40 py-2 pl-9 pr-3 text-xs text-white placeholder:text-zinc-500 focus:border-amber-500/50 focus:outline-none"
          />
        </div>
        <button
          type="button"
          disabled={submittingUrl || !externalUrl.trim()}
          onClick={() => void handleQueueExternalUrl()}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/15 disabled:opacity-50"
        >
          {submittingUrl ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CloudUpload className="h-3.5 w-3.5" />}
          Import from URL
        </button>
      </div>

      {uploadError && (
        <div className="flex items-start gap-2 rounded-lg border border-red-500/30 bg-red-500/10 p-2.5 text-xs text-red-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{uploadError}</span>
        </div>
      )}

      {/* Recent Worker Jobs */}
      {jobs.length > 0 && (
        <div className="space-y-2 border-t border-white/10 pt-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              Background Processing Jobs
            </span>
            <button
              type="button"
              onClick={() => void loadJobs()}
              className="inline-flex items-center gap-1 text-[11px] text-zinc-400 hover:text-white"
            >
              <RefreshCw className="h-3 w-3" /> Refresh
            </button>
          </div>
          <div className="max-h-44 space-y-2 overflow-y-auto pr-1">
            {jobs.slice(0, 5).map((job) => (
              <div key={job.id} className="rounded-lg border border-white/10 bg-black/30 p-2.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 truncate text-white">
                    {job.status === "completed" ? (
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                    ) : job.status === "failed" || job.status === "cancelled" ? (
                      <AlertTriangle className="h-3.5 w-3.5 text-red-400" />
                    ) : (
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-amber-400" />
                    )}
                    <span className="truncate font-medium">{job.file_name || job.source_url || job.id}</span>
                  </div>
                  <span className="shrink-0 text-[11px] uppercase text-zinc-400">{job.status}</span>
                </div>
                <div className="mt-1 flex justify-between text-[11px] text-zinc-400">
                  <span className="truncate">{job.stage_message || job.error_message || ""}</span>
                  <span className="ml-2 shrink-0">{job.progress_percent}%</span>
                </div>
                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className={`h-full transition-all ${
                      job.status === "failed"
                        ? "bg-red-500"
                        : job.status === "completed"
                        ? "bg-emerald-500"
                        : "bg-amber-500"
                    }`}
                    style={{ width: `${job.progress_percent}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
