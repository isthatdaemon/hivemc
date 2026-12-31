"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  X,
  Upload,
  Trash2,
  Loader2,
  FileCode2,
  Copy,
  Check,
  RefreshCw,
  Package,
  ShieldCheck,
  Archive,
  AlertTriangle,
  RotateCcw,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { extractModpackZip } from "@/lib/zip/extractZip";
import LargeModpackUploadPanel from "./LargeModpackUploadPanel";
import {
  bumpModpackVersionAction,
  deleteModpackFileAction,
  finalizeModpackBatchAction,
  listModpackFilesAction,
  registerModpackFilesBatchAction,
  type ModpackFileCategory,
  type ModpackFileRecord,
} from "@/actions/modpacks";

const CATEGORY_DIR_MAP: Record<ModpackFileCategory, string> = {
  mod: "mods",
  config: "config",
  resourcepack: "resourcepacks",
  shaderpack: "shaderpacks",
  library: "libraries",
  asset: "assets",
  other: "overrides",
};

const L = {
  en: {
    title: "Modpack File Manager",
    subtitle:
      "Upload a full modpack .zip archive (auto-extracted with folder structure preserved) or individual files. manifest.json regenerates automatically with SHA-256 checksums.",
    zipTitle: "Upload Full Modpack (.zip)",
    zipHint:
      "Extracts mods/, config/, resourcepacks/, shaderpacks/, verifies CRC-32, skips protected player files, hashes every file (SHA-256), and publishes manifest.json.",
    replaceExisting: "Clean replace (remove old files not in ZIP — runs only if 0 errors)",
    uploadZip: "Upload ZIP Archive",
    manifestUrl: "Live Manifest URL",
    copied: "Copied",
    version: "Manifest Version",
    bump: "Regenerate manifest.json",
    category: "Category",
    subpath: "Relative folder (optional)",
    required: "Required",
    uploadFiles: "Upload Individual File(s)",
    empty: "No files uploaded for this server yet.",
    all: "All",
    delConfirm: "Remove this file from the modpack manifest and storage?",
    close: "Close",
    files: "files",
    updated: "Updated",
    retryFailed: "Retry Failed Files",
  },
  ka: {
    title: "მოდპაკის ფაილების მართვა",
    subtitle:
      "ატვირთეთ სრული მოდპაკის .zip არქივი ან ცალკეული ფაილები. manifest.json ავტომატურად გენერირდება SHA-256 ჰეშებით.",
    zipTitle: "სრული მოდპაკის ატვირთვა (.zip)",
    zipHint:
      "შლის mods/, config/, resourcepacks/, shaderpacks/ საქაღალდეებს, ამოწმებს CRC-32-ს, იცავს მოთამაშის ფაილებს და ანახლებს manifest.json-ს.",
    replaceExisting: "სუფთა ჩანაცვლება (მხოლოდ 0 შეცდომის შემთხვევაში)",
    uploadZip: "ZIP არქივის ატვირთვა",
    manifestUrl: "Live Manifest URL",
    copied: "კოპირებულია",
    version: "Manifest ვერსია",
    bump: "manifest.json განახლება",
    category: "კატეგორია",
    subpath: "ქვესაქაღალდე (არასავალდებულო)",
    required: "სავალდებულო",
    uploadFiles: "ფაილ(ებ)ის ატვირთვა",
    empty: "ამ სერვერისთვის ფაილები ჯერ არ ატვირთულა.",
    all: "ყველა",
    delConfirm: "წაიშალოს ეს ფაილი მოდპაკის მანიფესტიდან?",
    close: "დახურვა",
    files: "ფაილი",
    updated: "განახლდა",
    retryFailed: "ხელახლა ცდა",
  },
};

interface PendingUploadItem {
  relativePath: string;
  category: ModpackFileCategory;
  data: Uint8Array;
  sizeBytes: number;
  required: boolean;
  error?: string;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

async function computeSha256HexBytes(data: Uint8Array): Promise<string> {
  const copy = new Uint8Array(data);
  const digest = await crypto.subtle.digest("SHA-256", copy);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function formatStorageError(rawMsg: string): string {
  const low = rawMsg.toLowerCase();
  if (low.includes("bucket not found")) {
    return "Storage bucket 'modpack-files' not found. Run Migration 012 & 014 in Supabase SQL Editor.";
  }
  if (low.includes("row-level security") || low.includes("not authorized") || low.includes("403")) {
    return "Permission denied by Supabase Storage policy. Ensure your account has admin/founder role and Migration 014 was run.";
  }
  if (low.includes("maximum allowed size") || low.includes("payload too large") || low.includes("413")) {
    return `${rawMsg} (Check Supabase Dashboard -> Storage -> Settings -> File size limit.)`;
  }
  return rawMsg;
}

export default function ModpackFilesModal({
  serverId,
  serverName,
  initialVersion,
  initialUpdatedAt,
  onClose,
  onMetaChanged,
}: {
  serverId: string;
  serverName: string;
  initialVersion: string;
  initialUpdatedAt?: string | null;
  onClose: () => void;
  onMetaChanged: (meta: { version: string; fileCount: number; totalSizeBytes: number }) => void;
}) {
  const { locale, pushToast } = useApp();
  const c = locale === "ka" ? L.ka : L.en;

  const [files, setFiles] = useState<ModpackFileRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [stageLabel, setStageLabel] = useState("");
  const [progressLabel, setProgressLabel] = useState("");
  const [progressPct, setProgressPct] = useState(0);
  const [failedItems, setFailedItems] = useState<PendingUploadItem[]>([]);
  const [fatalError, setFatalError] = useState<string | null>(null);
  const [replaceExisting, setReplaceExisting] = useState(false);
  const [category, setCategory] = useState<ModpackFileCategory>("mod");
  const [subpath, setSubpath] = useState("");
  const [required, setRequired] = useState(true);
  const [filterCat, setFilterCat] = useState<"all" | ModpackFileCategory>("all");
  const [version, setVersion] = useState(initialVersion || "1.0.0");
  const [customVersion, setCustomVersion] = useState(initialVersion || "1.0.0");
  const [updatedAt, setUpdatedAt] = useState(initialUpdatedAt || null);
  const [copied, setCopied] = useState(false);
  const [bumping, setBumping] = useState(false);

  const manifestUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/api/v1/launcher/manifest/${serverId}`
      : `/api/v1/launcher/manifest/${serverId}`;

  const loadFiles = useCallback(async () => {
    setLoading(true);
    const res = await listModpackFilesAction(serverId);
    if (res.ok && res.data) {
      setFiles(res.data);
    } else if (!res.ok) {
      pushToast(res.message || "Failed to load files", "error");
    }
    setLoading(false);
  }, [serverId, pushToast]);

  useEffect(() => {
    void loadFiles();
  }, [loadFiles]);

  const processUploadQueue = async (
    items: PendingUploadItem[],
    allowCleanReplace: boolean,
    skippedProtectedCount = 0
  ) => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setFatalError("Supabase browser client is unavailable. Check your environment variables.");
      return;
    }

    setBusy(true);
    setFatalError(null);
    setFailedItems([]);

    const totalBytes = items.reduce((sum, f) => sum + f.sizeBytes, 0);
    let completedCount = 0;
    let uploadedBytes = 0;
    const registeredPayload: Array<{
      filePath: string;
      category: ModpackFileCategory;
      storagePath: string;
      fileUrl: string;
      sha256: string;
      sizeBytes: number;
      required: boolean;
    }> = [];
    const failures: PendingUploadItem[] = [];

    const CONCURRENCY = 3;
    let cursor = 0;

    setStageLabel("Uploading & Hashing (SHA-256)");
    const worker = async () => {
      while (cursor < items.length) {
        const idx = cursor++;
        const item = items[idx];
        const storagePath = `${serverId}/${item.relativePath}`;

        let lastErr = "Unknown upload error";
        let succeeded = false;
        let sha256 = "";

        try {
          sha256 = await computeSha256HexBytes(item.data);
        } catch (err) {
          failures.push({
            ...item,
            error: `SHA-256 failed: ${err instanceof Error ? err.message : String(err)}`,
          });
          completedCount++;
          continue;
        }

        const blob = new Blob([new Uint8Array(item.data)], { type: "application/octet-stream" });

        for (let attempt = 1; attempt <= 3; attempt++) {
          try {
            const { error: uploadErr } = await supabase.storage
              .from("modpack-files")
              .upload(storagePath, blob, {
                upsert: true,
                contentType: "application/octet-stream",
              });

            if (uploadErr) {
              throw new Error(formatStorageError(uploadErr.message));
            }
            succeeded = true;
            break;
          } catch (err) {
            lastErr = err instanceof Error ? err.message : String(err);
            // Don't retry permanent permission/bucket errors
            if (lastErr.includes("bucket 'modpack-files'") || lastErr.includes("Permission denied")) {
              break;
            }
            if (attempt < 3) {
              await new Promise((r) => setTimeout(r, 700 * attempt));
            }
          }
        }

        completedCount++;
        if (succeeded) {
          const { data: pub } = supabase.storage.from("modpack-files").getPublicUrl(storagePath);
          uploadedBytes += item.sizeBytes;
          registeredPayload.push({
            filePath: item.relativePath,
            category: item.category,
            storagePath,
            fileUrl: pub.publicUrl,
            sha256,
            sizeBytes: item.sizeBytes,
            required: item.required,
          });
        } else {
          failures.push({ ...item, error: lastErr });
        }

        const pct = Math.min(86, 20 + Math.round((completedCount / Math.max(1, items.length)) * 66));
        setProgressPct(pct);
        setProgressLabel(
          `${completedCount}/${items.length}: ${item.relativePath} • ${formatBytes(uploadedBytes)} / ${formatBytes(totalBytes)}`
        );
      }
    };

    try {
      await Promise.all(
        Array.from({ length: Math.min(CONCURRENCY, items.length) }, () => worker())
      );

      if (registeredPayload.length === 0) {
        setFailedItems(failures);
        setFatalError(failures[0]?.error || "All file uploads failed. Nothing was saved.");
        pushToast("Upload failed — no files were saved.", "error");
        return;
      }

      // Batch register in database (50 rows per call)
      setStageLabel("Saving File Index");
      setProgressPct(90);
      setProgressLabel(`Registering ${registeredPayload.length} file(s) in database...`);

      const regRes = await registerModpackFilesBatchAction({
        serverId,
        files: registeredPayload,
      });

      if (!regRes.ok) {
        setFatalError(regRes.message || "Failed to register files in database.");
        pushToast(regRes.message || "Database registration failed.", "error");
        return;
      }

      // Generate manifest.json ONLY AFTER database registration succeeds
      setStageLabel("Generating manifest.json");
      setProgressPct(95);
      setProgressLabel("Publishing manifest.json with SHA-256 checksums...");

      const safeCleanReplace = allowCleanReplace && failures.length === 0;
      const fin = await finalizeModpackBatchAction({
        serverId,
        explicitVersion: customVersion !== version ? customVersion : undefined,
        replaceExisting: safeCleanReplace,
        uploadedPaths: safeCleanReplace ? registeredPayload.map((f) => f.filePath) : undefined,
      });

      if (!fin.ok || !fin.data) {
        setFatalError(fin.message || "Failed to generate manifest.json.");
        pushToast(fin.message || "Failed to publish manifest.json.", "error");
        return;
      }

      setVersion(fin.data.manifestVersion);
      setCustomVersion(fin.data.manifestVersion);
      setUpdatedAt(new Date().toISOString());
      onMetaChanged({
        version: fin.data.manifestVersion,
        fileCount: fin.data.fileCount,
        totalSizeBytes: fin.data.totalSizeBytes,
      });
      await loadFiles();

      if (failures.length > 0) {
        setFailedItems(failures);
        pushToast(
          `Uploaded ${registeredPayload.length} file(s), but ${failures.length} failed. Review errors below and retry.`,
          "error"
        );
      } else {
        setProgressPct(100);
        pushToast(
          `Published v${fin.data.manifestVersion} (${registeredPayload.length} files${
            skippedProtectedCount ? `, skipped ${skippedProtectedCount} protected` : ""
          })`,
          "success"
        );
      }
    } finally {
      setBusy(false);
      setStageLabel("");
      setProgressLabel("");
      setProgressPct(0);
    }
  };

  const handleZipUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const zipFile = e.target.files?.[0];
    if (!zipFile) return;

    setBusy(true);
    setFatalError(null);
    setFailedItems([]);
    setStageLabel("Extracting ZIP Archive");
    setProgressPct(3);
    setProgressLabel(`Reading ${zipFile.name} (${formatBytes(zipFile.size)})...`);

    try {
      const { files: extracted, skippedProtected } = await extractModpackZip(
        zipFile,
        (cur, tot, name) => {
          setProgressPct(Math.min(20, 3 + Math.round((cur / Math.max(1, tot)) * 17)));
          setProgressLabel(`Extracting (${cur}/${tot}): ${name}`);
        }
      );

      if (extracted.length === 0) {
        setBusy(false);
        setFatalError("No valid modpack files were found inside the ZIP archive.");
        return;
      }

      const queue: PendingUploadItem[] = extracted.map((f) => ({
        relativePath: f.relativePath,
        category: f.category,
        data: f.data,
        sizeBytes: f.sizeBytes,
        required: true,
      }));

      await processUploadQueue(queue, replaceExisting, skippedProtected.length);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setFatalError(`ZIP extraction failed: ${msg}`);
      pushToast(`ZIP extraction failed: ${msg}`, "error");
      setBusy(false);
      setStageLabel("");
      setProgressLabel("");
      setProgressPct(0);
    } finally {
      e.target.value = "";
    }
  };

  const handleIndividualUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files || []);
    if (selected.length === 0) return;

    setFatalError(null);
    setFailedItems([]);

    try {
      const baseDir = subpath.trim()
        ? subpath.trim().replace(/\\/g, "/").replace(/^\/+|\/+$/g, "")
        : CATEGORY_DIR_MAP[category];

      const queue: PendingUploadItem[] = [];
      for (const file of selected) {
        const data = new Uint8Array(await file.arrayBuffer());
        const safeName = file.name.replace(/[/\\]+/g, "_");
        queue.push({
          relativePath: `${baseDir}/${safeName}`,
          category,
          data,
          sizeBytes: file.size,
          required,
        });
      }

      await processUploadQueue(queue, false, 0);
    } finally {
      e.target.value = "";
    }
  };

  const handleRetryFailed = async () => {
    if (failedItems.length === 0) return;
    await processUploadQueue(failedItems, false, 0);
  };

  const handleDelete = async (fileId: string) => {
    if (!confirm(c.delConfirm)) return;
    const res = await deleteModpackFileAction(fileId);
    if (!res.ok) {
      pushToast(res.message || "Delete failed", "error");
      return;
    }
    if (res.data) {
      setVersion(res.data.manifestVersion);
      setCustomVersion(res.data.manifestVersion);
      setUpdatedAt(new Date().toISOString());
      onMetaChanged({
        version: res.data.manifestVersion,
        fileCount: res.data.fileCount,
        totalSizeBytes: res.data.totalSizeBytes,
      });
    }
    setFiles((prev) => prev.filter((f) => f.id !== fileId));
    pushToast("File removed & manifest.json updated", "success");
  };

  const handleBumpVersion = async () => {
    setBumping(true);
    const res = await bumpModpackVersionAction(serverId, customVersion);
    setBumping(false);
    if (!res.ok) {
      pushToast(res.message || "Version update failed", "error");
      return;
    }
    if (res.data) {
      setVersion(res.data.manifestVersion);
      setCustomVersion(res.data.manifestVersion);
      setUpdatedAt(new Date().toISOString());
      onMetaChanged({
        version: res.data.manifestVersion,
        fileCount: res.data.fileCount,
        totalSizeBytes: res.data.totalSizeBytes,
      });
      pushToast(`manifest.json v${res.data.manifestVersion} regenerated`, "success");
    }
  };

  const copyManifest = async () => {
    try {
      await navigator.clipboard.writeText(manifestUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  const filtered = filterCat === "all" ? files : files.filter((f) => f.category === filterCat);
  const totalBytes = files.reduce((sum, f) => sum + f.sizeBytes, 0);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#121215] shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-white/10 p-5">
          <div>
            <h3 className="flex items-center gap-2 text-lg font-extrabold text-white">
              <Package className="h-5 w-5 text-[#FFB800]" />
              {c.title} — <span className="text-[#FFB800]">{serverName}</span>
            </h3>
            <p className="mt-1 text-xs text-zinc-400">{c.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-white/10 p-1.5 text-zinc-400 hover:border-white/30 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Manifest Info Bar */}
        <div className="grid gap-3 border-b border-white/10 bg-[#0D0D0F] p-4 sm:grid-cols-2">
          <div>
            <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">
              {c.manifestUrl}
            </label>
            <div className="mt-1 flex items-center gap-2">
              <input
                readOnly
                value={manifestUrl}
                className="w-full rounded-lg border border-white/10 bg-[#18181B] px-2.5 py-1.5 font-mono text-[11px] text-zinc-300"
              />
              <button
                type="button"
                onClick={copyManifest}
                className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-white/10 bg-[#18181B] px-2.5 py-1.5 text-xs text-zinc-200 hover:border-[#FFB800] cursor-pointer"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? c.copied : "Copy"}
              </button>
            </div>
          </div>
          <div>
            <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">
              {c.version}: v{version} • {files.length} {c.files} • {formatBytes(totalBytes)}
              {updatedAt ? ` • ${c.updated}: ${new Date(updatedAt).toLocaleDateString()}` : ""}
            </label>
            <div className="mt-1 flex items-center gap-2">
              <input
                value={customVersion}
                onChange={(e) => setCustomVersion(e.target.value)}
                placeholder="1.0.1"
                className="w-28 rounded-lg border border-white/10 bg-[#18181B] px-2.5 py-1.5 font-mono text-xs text-white"
              />
              <button
                type="button"
                onClick={handleBumpVersion}
                disabled={bumping || busy}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#FFB800]/40 bg-[#FFB800]/10 px-3 py-1.5 text-xs font-bold text-[#FFB800] hover:bg-[#FFB800]/20 cursor-pointer"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${bumping ? "animate-spin" : ""}`} />
                {c.bump}
              </button>
            </div>
          </div>
        </div>

        {/* Direct-to-R2/B2 Multipart Upload & Background Worker Panel */}
        <div className="mb-4">
          <LargeModpackUploadPanel
            serverId={serverId}
            replaceExisting={replaceExisting}
            onCompleted={() => void loadFiles()}
          />
        </div>

        {/* Full ZIP Modpack Uploader */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#FFB800]/25 bg-[#FFB800]/5 p-4">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 text-xs font-extrabold text-[#FFB800]">
              <Archive className="h-4 w-4" />
              {c.zipTitle}
            </div>
            <p className="mt-0.5 text-[11px] text-zinc-400">{c.zipHint}</p>
            <label className="mt-1.5 inline-flex items-center gap-2 text-[11px] text-zinc-300 cursor-pointer">
              <input
                type="checkbox"
                checked={replaceExisting}
                onChange={(e) => setReplaceExisting(e.target.checked)}
              />
              {c.replaceExisting}
            </label>
          </div>
          <label className={`inline-flex shrink-0 items-center gap-2 rounded-xl bg-gradient-to-r from-[#FFB800] to-[#FF8A00] px-4 py-2.5 text-xs font-extrabold text-black hover:brightness-110 cursor-pointer ${busy ? "opacity-60 pointer-events-none" : ""}`}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Archive className="h-4 w-4" />}
            {c.uploadZip}
            <input
              type="file"
              accept=".zip,application/zip"
              disabled={busy}
              onChange={handleZipUpload}
              className="hidden"
            />
          </label>
        </div>

        {/* Live 4-Stage Progress Bar */}
        {busy && (
          <div className="border-b border-white/10 bg-[#0D0D0F] px-4 py-3 space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-[11px]">
              <span className="font-bold text-[#FFB800]">{stageLabel}</span>
              <span className="font-mono font-bold text-[#FFB800]">{progressPct}%</span>
            </div>
            <div className="truncate font-mono text-[11px] text-zinc-300">{progressLabel}</div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#FFB800] to-[#FF8A00] transition-all duration-200"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        )}

        {/* Fatal Error Banner */}
        {fatalError && (
          <div className="flex items-start gap-2.5 border-b border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-300">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-rose-400" />
            <div className="flex-1 break-words">{fatalError}</div>
          </div>
        )}

        {/* Failed Files Retry Panel */}
        {failedItems.length > 0 && !busy && (
          <div className="border-b border-amber-500/30 bg-amber-500/10 px-4 py-3 space-y-2 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold text-amber-300">
                {failedItems.length} file(s) failed to upload:
              </span>
              <button
                type="button"
                onClick={handleRetryFailed}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#FFB800] px-3 py-1 text-[11px] font-extrabold text-black hover:brightness-110 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                {c.retryFailed}
              </button>
            </div>
            <div className="max-h-24 overflow-y-auto space-y-1 font-mono text-[10px] text-amber-200/90">
              {failedItems.map((fi) => (
                <div key={fi.relativePath}>
                  • {fi.relativePath}: {fi.error}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Individual File Upload Controls */}
        <div className="flex flex-wrap items-end gap-3 border-b border-white/10 bg-[#18181B]/60 p-3.5">
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-zinc-400 mb-1">
              {c.category}
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as ModpackFileCategory)}
              className="rounded-lg border border-white/10 bg-[#0D0D0F] px-3 py-1.5 text-xs text-white"
            >
              <option value="mod">Mods (.jar)</option>
              <option value="config">Configs (.toml/.json/.cfg)</option>
              <option value="resourcepack">Resource Packs (.zip)</option>
              <option value="shaderpack">Shader Packs (.zip)</option>
              <option value="library">Libraries (.jar)</option>
              <option value="asset">Assets</option>
              <option value="other">Other Overrides</option>
            </select>
          </div>
          <div className="min-w-[160px] flex-1">
            <label className="block text-[10px] font-bold uppercase tracking-wider text-zinc-400 mb-1">
              {c.subpath}
            </label>
            <input
              value={subpath}
              onChange={(e) => setSubpath(e.target.value)}
              placeholder={`Default: ${CATEGORY_DIR_MAP[category]}/`}
              className="w-full rounded-lg border border-white/10 bg-[#0D0D0F] px-3 py-1.5 text-xs text-white"
            />
          </div>
          <label className="inline-flex items-center gap-2 pb-1.5 text-xs text-zinc-300 cursor-pointer">
            <input
              type="checkbox"
              checked={required}
              onChange={(e) => setRequired(e.target.checked)}
            />
            {c.required}
          </label>
          <label className={`inline-flex items-center gap-2 rounded-lg border border-white/15 bg-[#0D0D0F] px-3 py-1.5 text-xs font-bold text-zinc-200 hover:border-[#FFB800] cursor-pointer ${busy ? "opacity-60 pointer-events-none" : ""}`}>
            <Upload className="h-3.5 w-3.5" />
            {c.uploadFiles}
            <input
              type="file"
              multiple
              disabled={busy}
              onChange={handleIndividualUpload}
              className="hidden"
            />
          </label>
        </div>

        {/* Category Filter Tabs */}
        <div className="flex flex-wrap gap-1.5 border-b border-white/10 px-4 py-2">
          {(["all", "mod", "config", "resourcepack", "shaderpack", "library", "asset", "other"] as const).map(
            (cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setFilterCat(cat)}
                className={`rounded-md px-2.5 py-1 text-[11px] font-semibold capitalize cursor-pointer ${
                  filterCat === cat
                    ? "bg-[#FFB800] text-black"
                    : "bg-white/5 text-zinc-400 hover:text-white"
                }`}
              >
                {cat === "all" ? `${c.all} (${files.length})` : cat}
              </button>
            )
          )}
        </div>

        {/* Files List */}
        <div className="flex-1 overflow-y-auto p-4">
          {loading ? (
            <div className="flex justify-center py-10">
              <Loader2 className="h-6 w-6 animate-spin text-[#FFB800]" />
            </div>
          ) : filtered.length === 0 ? (
            <p className="py-10 text-center text-xs text-zinc-500">{c.empty}</p>
          ) : (
            <div className="space-y-1.5">
              {filtered.map((f) => (
                <div
                  key={f.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#0D0D0F] px-3.5 py-2 text-xs"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <FileCode2 className="h-4 w-4 shrink-0 text-[#FFB800]" />
                    <div className="min-w-0">
                      <div className="truncate font-mono font-semibold text-white">
                        {f.filePath}
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-[10px] text-zinc-400">
                        <span className="rounded bg-white/10 px-1.5 py-0.5 uppercase text-zinc-200">
                          {f.category}
                        </span>
                        <span>{formatBytes(f.sizeBytes)}</span>
                        <span className="inline-flex items-center gap-0.5 font-mono text-emerald-400">
                          <ShieldCheck className="h-3 w-3" />
                          {f.sha256.slice(0, 12)}…
                        </span>
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDelete(f.id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 text-rose-400 hover:bg-rose-500/20 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex justify-end border-t border-white/10 p-3.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-white/15 px-4 py-1.5 text-xs font-semibold text-zinc-200 hover:border-white/30 cursor-pointer"
          >
            {c.close}
          </button>
        </div>
      </div>
    </div>
  );
}
