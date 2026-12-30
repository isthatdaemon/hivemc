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
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import {
  bumpModpackVersionAction,
  deleteModpackFileAction,
  listModpackFilesAction,
  registerModpackFileAction,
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
    subtitle: "Upload mods, configs, resource packs, shaders, and assets. Changes sync automatically with the launcher via SHA-256 manifest.",
    manifestUrl: "Live Manifest URL",
    copied: "Copied",
    version: "Manifest Version",
    bump: "Bump Version",
    category: "Category",
    subpath: "Relative folder (optional)",
    required: "Required",
    uploadFiles: "Upload File(s)",
    uploading: "Hashing & uploading...",
    empty: "No files uploaded for this server yet.",
    all: "All",
    delConfirm: "Remove this file from the modpack manifest and storage?",
    close: "Close",
    totalSize: "Total size",
    files: "files",
  },
  ka: {
    title: "მოდპაკის ფაილების მართვა",
    subtitle: "ატვირთეთ მოდები, კონფიგები, რესურსპაკები, შეიდერები და ასეტები. ცვლილებები ავტომატურად სინქრონიზდება ლაუნჩერთან.",
    manifestUrl: "Live Manifest URL",
    copied: "კოპირებულია",
    version: "Manifest ვერსია",
    bump: "ვერსიის განახლება",
    category: "კატეგორია",
    subpath: "ქვესაქაღალდე (არასავალდებულო)",
    required: "სავალდებულო",
    uploadFiles: "ფაილ(ებ)ის ატვირთვა",
    uploading: "იტვირთება...",
    empty: "ამ სერვერისთვის ფაილები ჯერ არ ატვირთულა.",
    all: "ყველა",
    delConfirm: "წაიშალოს ეს ფაილი მოდპაკის მანიფესტიდან?",
    close: "დახურვა",
    totalSize: "საერთო ზომა",
    files: "ფაილი",
  },
};

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

async function computeSha256Hex(file: File): Promise<string> {
  const buf = await file.arrayBuffer();
  const digest = await crypto.subtle.digest("SHA-256", buf);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export default function ModpackFilesModal({
  serverId,
  serverName,
  initialVersion,
  onClose,
  onVersionChanged,
}: {
  serverId: string;
  serverName: string;
  initialVersion: string;
  onClose: () => void;
  onVersionChanged: (nextVersion: string) => void;
}) {
  const { locale, pushToast } = useApp();
  const c = locale === "ka" ? L.ka : L.en;

  const [files, setFiles] = useState<ModpackFileRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [uploadStatus, setUploadStatus] = useState("");
  const [category, setCategory] = useState<ModpackFileCategory>("mod");
  const [subpath, setSubpath] = useState("");
  const [required, setRequired] = useState(true);
  const [filterCat, setFilterCat] = useState<"all" | ModpackFileCategory>("all");
  const [version, setVersion] = useState(initialVersion || "1.0.0");
  const [customVersion, setCustomVersion] = useState(initialVersion || "1.0.0");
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

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files || []);
    if (selected.length === 0) return;

    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      pushToast("Supabase client unavailable", "error");
      return;
    }

    setUploading(true);
    let successCount = 0;

    try {
      for (let i = 0; i < selected.length; i++) {
        const file = selected[i];
        setUploadStatus(`${i + 1}/${selected.length}: ${file.name}`);

        const sha256 = await computeSha256Hex(file);
        const baseDir = subpath.trim()
          ? subpath.trim().replace(/\\/g, "/").replace(/^\/+|\/+$/g, "")
          : CATEGORY_DIR_MAP[category];
        const safeName = file.name.replace(/[/\\]+/g, "_");
        const relativePath = `${baseDir}/${safeName}`;
        const storagePath = `${serverId}/${relativePath}`;

        const { error: uploadErr } = await supabase.storage
          .from("modpack-files")
          .upload(storagePath, file, {
            upsert: true,
            contentType: file.type || "application/octet-stream",
          });

        if (uploadErr) {
          pushToast(`${file.name}: ${uploadErr.message}`, "error");
          continue;
        }

        const { data: pub } = supabase.storage
          .from("modpack-files")
          .getPublicUrl(storagePath);

        const regRes = await registerModpackFileAction({
          serverId,
          filePath: relativePath,
          category,
          storagePath,
          fileUrl: pub.publicUrl,
          sha256,
          sizeBytes: file.size,
          required,
        });

        if (regRes.ok) {
          successCount++;
          if (regRes.data?.manifestVersion) {
            setVersion(regRes.data.manifestVersion);
            setCustomVersion(regRes.data.manifestVersion);
            onVersionChanged(regRes.data.manifestVersion);
          }
        } else {
          pushToast(`${file.name}: ${regRes.message || "DB error"}`, "error");
        }
      }

      if (successCount > 0) {
        pushToast(`Uploaded ${successCount} file(s)`, "success");
        await loadFiles();
      }
    } finally {
      setUploading(false);
      setUploadStatus("");
      e.target.value = "";
    }
  };

  const handleDelete = async (fileId: string) => {
    if (!confirm(c.delConfirm)) return;
    const res = await deleteModpackFileAction(fileId);
    if (!res.ok) {
      pushToast(res.message || "Delete failed", "error");
      return;
    }
    if (res.data?.manifestVersion) {
      setVersion(res.data.manifestVersion);
      setCustomVersion(res.data.manifestVersion);
      onVersionChanged(res.data.manifestVersion);
    }
    setFiles((prev) => prev.filter((f) => f.id !== fileId));
    pushToast("File removed", "success");
  };

  const handleBumpVersion = async () => {
    setBumping(true);
    const res = await bumpModpackVersionAction(serverId, customVersion);
    setBumping(false);
    if (!res.ok) {
      pushToast(res.message || "Version update failed", "error");
      return;
    }
    if (res.data?.manifestVersion) {
      setVersion(res.data.manifestVersion);
      setCustomVersion(res.data.manifestVersion);
      onVersionChanged(res.data.manifestVersion);
      pushToast(`Manifest v${res.data.manifestVersion} published`, "success");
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
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#121215] shadow-2xl">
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
              {c.version} (active: v{version} • {files.length} {c.files} • {formatBytes(totalBytes)})
            </label>
            <div className="mt-1 flex items-center gap-2">
              <input
                value={customVersion}
                onChange={(e) => setCustomVersion(e.target.value)}
                placeholder="1.0.1"
                className="w-32 rounded-lg border border-white/10 bg-[#18181B] px-2.5 py-1.5 font-mono text-xs text-white"
              />
              <button
                type="button"
                onClick={handleBumpVersion}
                disabled={bumping}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#FFB800]/40 bg-[#FFB800]/10 px-3 py-1.5 text-xs font-bold text-[#FFB800] hover:bg-[#FFB800]/20 cursor-pointer"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${bumping ? "animate-spin" : ""}`} />
                {c.bump}
              </button>
            </div>
          </div>
        </div>

        {/* Upload Controls */}
        <div className="flex flex-wrap items-end gap-3 border-b border-white/10 bg-[#18181B]/60 p-4">
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-zinc-400 mb-1">
              {c.category}
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as ModpackFileCategory)}
              className="rounded-lg border border-white/10 bg-[#0D0D0F] px-3 py-2 text-xs text-white"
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
          <div className="min-w-[180px] flex-1">
            <label className="block text-[10px] font-bold uppercase tracking-wider text-zinc-400 mb-1">
              {c.subpath}
            </label>
            <input
              value={subpath}
              onChange={(e) => setSubpath(e.target.value)}
              placeholder={`Default: ${CATEGORY_DIR_MAP[category]}/`}
              className="w-full rounded-lg border border-white/10 bg-[#0D0D0F] px-3 py-2 text-xs text-white"
            />
          </div>
          <label className="inline-flex items-center gap-2 pb-2 text-xs text-zinc-300 cursor-pointer">
            <input
              type="checkbox"
              checked={required}
              onChange={(e) => setRequired(e.target.checked)}
            />
            {c.required}
          </label>
          <label className="inline-flex items-center gap-2 rounded-lg bg-[#FFB800] px-4 py-2 text-xs font-extrabold text-black hover:brightness-110 cursor-pointer">
            {uploading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Upload className="h-4 w-4" />
            )}
            {uploading ? uploadStatus || c.uploading : c.uploadFiles}
            <input
              type="file"
              multiple
              disabled={uploading}
              onChange={handleUpload}
              className="hidden"
            />
          </label>
        </div>

        {/* Category Filter Tabs */}
        <div className="flex flex-wrap gap-1.5 border-b border-white/10 px-4 py-2.5">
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
            <div className="flex justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-[#FFB800]" />
            </div>
          ) : filtered.length === 0 ? (
            <p className="py-12 text-center text-xs text-zinc-500">{c.empty}</p>
          ) : (
            <div className="space-y-1.5">
              {filtered.map((f) => (
                <div
                  key={f.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#0D0D0F] px-3.5 py-2.5 text-xs"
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
        <div className="flex justify-end border-t border-white/10 p-4">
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
