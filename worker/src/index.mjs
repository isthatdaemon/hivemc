import "dotenv/config";
import fs from "fs";
import fsp from "fs/promises";
import path from "path";
import crypto from "crypto";
import http from "http";
import { pipeline } from "stream/promises";
import { Readable } from "stream";
import yauzl from "yauzl";
import { createClient } from "@supabase/supabase-js";
import { S3Client, GetObjectCommand, PutObjectCommand, DeleteObjectCommand } from "@aws-sdk/client-s3";

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const S3_ENDPOINT = (process.env.MODPACK_S3_ENDPOINT || "").replace(/\/+$/, "");
const S3_REGION = process.env.MODPACK_S3_REGION || "auto";
const S3_BUCKET = process.env.MODPACK_S3_BUCKET || "";
const S3_ACCESS_KEY_ID = process.env.MODPACK_S3_ACCESS_KEY_ID || "";
const S3_SECRET_ACCESS_KEY = process.env.MODPACK_S3_SECRET_ACCESS_KEY || "";
const PUBLIC_BASE_URL = (process.env.MODPACK_PUBLIC_BASE_URL || "").replace(/\/+$/, "");
const WORK_DIR = process.env.WORK_DIR || "/tmp/hive-modpack-worker";
const POLL_INTERVAL_MS = Math.max(2000, Number(process.env.POLL_INTERVAL_MS || 5000));
const UPLOAD_CONCURRENCY = Math.max(1, Math.min(12, Number(process.env.UPLOAD_CONCURRENCY || 6)));
const PORT = Number(process.env.PORT || 8787);
const WORKER_SECRET = process.env.MODPACK_WORKER_SECRET || "";

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  console.error("[Worker] Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY.");
  process.exit(1);
}
if (!S3_ENDPOINT || !S3_BUCKET || !S3_ACCESS_KEY_ID || !S3_SECRET_ACCESS_KEY || !PUBLIC_BASE_URL) {
  console.error("[Worker] Missing S3/R2/B2 storage environment variables.");
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const s3 = new S3Client({
  region: S3_REGION,
  endpoint: S3_ENDPOINT,
  credentials: {
    accessKeyId: S3_ACCESS_KEY_ID,
    secretAccessKey: S3_SECRET_ACCESS_KEY,
  },
  forcePathStyle: process.env.MODPACK_STORAGE_PROVIDER === "minio",
});

const PROTECTED_PLAYER_PATHS = [
  "options.txt",
  "optionsof.txt",
  "optionsshaders.txt",
  "servers.dat",
  "screenshots",
  "saves",
  "logs",
  "crash-reports",
  "config/jei/bookmarks.ini",
  "journeymap/data",
  "xaero",
];

function isProtectedPath(relPath) {
  const norm = relPath.replace(/\\/g, "/").replace(/^\/+/, "").toLowerCase();
  return PROTECTED_PLAYER_PATHS.some((p) => norm === p || norm.startsWith(`${p}/`));
}

function isJunkEntry(relPath) {
  const norm = relPath.replace(/\\/g, "/").replace(/^\/+/, "");
  if (!norm) return true;
  if (norm.startsWith("__MACOSX/") || norm.includes("/__MACOSX/")) return true;
  const base = path.posix.basename(norm);
  if (base === ".DS_Store" || base === "Thumbs.db" || base === "desktop.ini" || base.startsWith("._")) {
    return true;
  }
  return false;
}

function sanitizeRelativePath(raw) {
  const clean = raw.replace(/\\/g, "/").replace(/^\/+/, "");
  const parts = clean.split("/").filter((s) => s && s !== "." && s !== "..");
  return parts.join("/");
}

function detectCategory(relPath) {
  const lower = relPath.toLowerCase();
  if (lower.startsWith("mods/")) return "mod";
  if (lower.startsWith("config/") || lower.startsWith("defaultconfigs/") || lower.startsWith("kubejs/")) return "config";
  if (lower.startsWith("resourcepacks/")) return "resourcepack";
  if (lower.startsWith("shaderpacks/")) return "shaderpack";
  if (lower.startsWith("libraries/")) return "library";
  if (lower.startsWith("assets/")) return "asset";
  return "other";
}

function buildPublicUrl(key) {
  return `${PUBLIC_BASE_URL}/${key.replace(/^\/+/, "").split("/").map((s) => encodeURIComponent(s)).join("/")}`;
}

function guessContentType(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  const map = {
    ".jar": "application/java-archive",
    ".zip": "application/zip",
    ".json": "application/json",
    ".toml": "text/plain; charset=utf-8",
    ".cfg": "text/plain; charset=utf-8",
    ".txt": "text/plain; charset=utf-8",
    ".properties": "text/plain; charset=utf-8",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".ogg": "audio/ogg",
    ".mcmeta": "application/json",
  };
  return map[ext] || "application/octet-stream";
}

function bumpPatchVersion(version) {
  const base = (version || "1.0.0").trim();
  const match = base.match(/^(\d+)\.(\d+)\.(\d+)$/);
  if (!match) return `${base}.1`;
  return `${match[1]}.${match[2]}.${Number(match[3]) + 1}`;
}

function normalizeLoader(raw) {
  const v = (raw || "neoforge").toLowerCase();
  if (v.includes("neoforge")) return "neoforge";
  if (v.includes("quilt")) return "quilt";
  if (v.includes("fabric")) return "fabric";
  if (v.includes("forge")) return "forge";
  return "vanilla";
}

async function updateJob(jobId, patch) {
  const { error } = await supabase
    .from("modpack_jobs")
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq("id", jobId);
  if (error) {
    console.warn(`[Worker] Failed to update job ${jobId}:`, error.message);
  }
}

async function sha256File(filePath) {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash("sha256");
    const stream = fs.createReadStream(filePath);
    stream.on("error", reject);
    stream.on("data", (chunk) => hash.update(chunk));
    stream.on("end", () => resolve(hash.digest("hex")));
  });
}

async function downloadFromS3(key, destPath, jobId) {
  const res = await s3.send(new GetObjectCommand({ Bucket: S3_BUCKET, Key: key }));
  const totalBytes = Number(res.ContentLength || 0);
  let downloaded = 0;
  let lastUpdate = 0;

  const bodyStream = res.Body;
  if (!bodyStream) throw new Error("Empty S3 response stream.");

  bodyStream.on("data", (chunk) => {
    downloaded += chunk.length;
    const now = Date.now();
    if (now - lastUpdate > 1500) {
      lastUpdate = now;
      const pct = totalBytes > 0 ? Math.min(20, Math.round(5 + (downloaded / totalBytes) * 15)) : 12;
      void updateJob(jobId, {
        status: "downloading",
        progress_percent: pct,
        bytes_total: totalBytes,
        bytes_done: downloaded,
        stage_message: `Downloading archive from storage (${(downloaded / 1048576).toFixed(1)} MB${totalBytes ? ` / ${(totalBytes / 1048576).toFixed(1)} MB` : ""})...`,
      });
    }
  });

  await pipeline(bodyStream, fs.createWriteStream(destPath));
  return totalBytes || downloaded;
}

async function downloadFromUrl(url, destPath, jobId) {
  const res = await fetch(url, { redirect: "follow" });
  if (!res.ok || !res.body) {
    throw new Error(`External URL download failed (HTTP ${res.status}): ${res.statusText}`);
  }
  const totalBytes = Number(res.headers.get("content-length") || 0);
  let downloaded = 0;
  let lastUpdate = 0;

  const readable = Readable.fromWeb(res.body);
  readable.on("data", (chunk) => {
    downloaded += chunk.length;
    const now = Date.now();
    if (now - lastUpdate > 1500) {
      lastUpdate = now;
      const pct = totalBytes > 0 ? Math.min(20, Math.round(5 + (downloaded / totalBytes) * 15)) : 12;
      void updateJob(jobId, {
        status: "downloading",
        progress_percent: pct,
        bytes_total: totalBytes,
        bytes_done: downloaded,
        stage_message: `Downloading from URL (${(downloaded / 1048576).toFixed(1)} MB${totalBytes ? ` / ${(totalBytes / 1048576).toFixed(1)} MB` : ""})...`,
      });
    }
  });

  await pipeline(readable, fs.createWriteStream(destPath));
  return totalBytes || downloaded;
}

function listZipEntries(zipPath) {
  return new Promise((resolve, reject) => {
    const entries = [];
    yauzl.open(zipPath, { lazyEntries: true }, (err, zipfile) => {
      if (err || !zipfile) return reject(err || new Error("Unable to open ZIP archive."));
      zipfile.readEntry();
      zipfile.on("entry", (entry) => {
        if (!entry.fileName.endsWith("/")) {
          const clean = sanitizeRelativePath(entry.fileName);
          if (clean && !isJunkEntry(clean)) {
            entries.push(clean);
          }
        }
        zipfile.readEntry();
      });
      zipfile.on("end", () => resolve(entries));
      zipfile.on("error", reject);
    });
  });
}

function detectCommonRootPrefix(paths) {
  if (paths.length === 0) return "";
  const firstSegs = paths.map((p) => p.split("/")[0]);
  const candidate = firstSegs[0];
  if (!candidate) return "";
  if (paths.every((p) => p.startsWith(`${candidate}/`))) {
    const knownTop = new Set(["mods", "config", "defaultconfigs", "resourcepacks", "shaderpacks", "kubejs", "scripts", "libraries", "assets"]);
    if (!knownTop.has(candidate.toLowerCase())) {
      return `${candidate}/`;
    }
  }
  return "";
}

async function extractZipToDisk(zipPath, extractDir, prefixToStrip, jobId) {
  const extracted = [];
  await fsp.mkdir(extractDir, { recursive: true });

  await new Promise((resolve, reject) => {
    yauzl.open(zipPath, { lazyEntries: true }, (err, zipfile) => {
      if (err || !zipfile) return reject(err || new Error("Unable to open ZIP archive."));
      let count = 0;

      zipfile.readEntry();
      zipfile.on("entry", (entry) => {
        if (entry.fileName.endsWith("/")) {
          zipfile.readEntry();
          return;
        }

        let rel = sanitizeRelativePath(entry.fileName);
        if (!rel || isJunkEntry(rel)) {
          zipfile.readEntry();
          return;
        }
        if (prefixToStrip && rel.startsWith(prefixToStrip)) {
          rel = rel.slice(prefixToStrip.length);
        }
        if (!rel || isProtectedPath(rel)) {
          zipfile.readEntry();
          return;
        }

        const outPath = path.resolve(extractDir, rel);
        if (!outPath.startsWith(path.resolve(extractDir) + path.sep)) {
          zipfile.readEntry();
          return;
        }

        zipfile.openReadStream(entry, async (streamErr, readStream) => {
          if (streamErr || !readStream) return reject(streamErr || new Error(`Failed reading ${rel}`));
          try {
            await fsp.mkdir(path.dirname(outPath), { recursive: true });
            await pipeline(readStream, fs.createWriteStream(outPath));
            const stat = await fsp.stat(outPath);
            extracted.push({ relPath: rel, fullPath: outPath, sizeBytes: stat.size });
            count += 1;
            if (count % 25 === 0) {
              void updateJob(jobId, {
                status: "extracting",
                progress_percent: 32,
                files_done: count,
                stage_message: `Extracted ${count} files...`,
              });
            }
            zipfile.readEntry();
          } catch (pipeErr) {
            reject(pipeErr);
          }
        });
      });

      zipfile.on("end", resolve);
      zipfile.on("error", reject);
    });
  });

  return extracted;
}

async function uploadFileWithRetry(localPath, storageKey, contentType, attempts = 3) {
  let lastErr;
  for (let i = 1; i <= attempts; i++) {
    try {
      await s3.send(
        new PutObjectCommand({
          Bucket: S3_BUCKET,
          Key: storageKey,
          Body: fs.createReadStream(localPath),
          ContentType: contentType,
        })
      );
      return;
    } catch (err) {
      lastErr = err;
      if (i < attempts) {
        await new Promise((r) => setTimeout(r, 800 * i));
      }
    }
  }
  throw lastErr;
}

async function runPool(items, concurrency, fn) {
  let idx = 0;
  const workers = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (idx < items.length) {
      const current = idx++;
      await fn(items[current], current);
    }
  });
  await Promise.all(workers);
}

async function processJob(job) {
  const jobDir = path.join(WORK_DIR, job.id);
  const zipPath = path.join(jobDir, "archive.zip");
  const extractDir = path.join(jobDir, "extracted");

  console.log(`[Worker] Starting job ${job.id} for server "${job.server_id}" (${job.source_type})`);
  await fsp.mkdir(jobDir, { recursive: true });

  try {
    await updateJob(job.id, {
      status: "downloading",
      progress_percent: 5,
      started_at: new Date().toISOString(),
      error_message: null,
      stage_message: "Downloading modpack ZIP archive...",
    });

    if (job.source_type === "upload" && job.source_key) {
      await downloadFromS3(job.source_key, zipPath, job.id);
    } else if (job.source_type === "external_url" && job.source_url) {
      await downloadFromUrl(job.source_url, zipPath, job.id);
    } else {
      throw new Error("Job is missing a valid source_key or source_url.");
    }

    await updateJob(job.id, {
      status: "extracting",
      progress_percent: 22,
      stage_message: "Inspecting ZIP structure...",
    });

    const entryPaths = await listZipEntries(zipPath);
    if (entryPaths.length === 0) {
      throw new Error("The ZIP archive appears to be empty or invalid.");
    }
    const prefix = detectCommonRootPrefix(entryPaths);
    const extractedFiles = await extractZipToDisk(zipPath, extractDir, prefix, job.id);
    if (extractedFiles.length === 0) {
      throw new Error("No valid modpack files remained after filtering junk and protected player paths.");
    }

    const totalBytes = extractedFiles.reduce((sum, f) => sum + f.sizeBytes, 0);
    await updateJob(job.id, {
      status: "hashing",
      progress_percent: 40,
      files_total: extractedFiles.length,
      files_done: 0,
      bytes_total: totalBytes,
      bytes_done: 0,
      stage_message: `Computing SHA-256 checksums for ${extractedFiles.length} files...`,
    });

    const records = [];
    for (let i = 0; i < extractedFiles.length; i++) {
      const f = extractedFiles[i];
      const sha256 = await sha256File(f.fullPath);
      const storageKey = `servers/${job.server_id}/${f.relPath}`;
      records.push({
        localPath: f.fullPath,
        relPath: f.relPath,
        category: detectCategory(f.relPath),
        storageKey,
        fileUrl: buildPublicUrl(storageKey),
        sha256,
        sizeBytes: f.sizeBytes,
      });
      if ((i + 1) % 25 === 0 || i + 1 === extractedFiles.length) {
        const pct = 40 + Math.round(((i + 1) / extractedFiles.length) * 15);
        await updateJob(job.id, {
          progress_percent: pct,
          files_done: i + 1,
          stage_message: `Hashed ${i + 1} / ${extractedFiles.length} files...`,
        });
      }
    }

    await updateJob(job.id, {
      status: "uploading_files",
      progress_percent: 55,
      files_done: 0,
      bytes_done: 0,
      stage_message: `Uploading ${records.length} files to object storage...`,
    });

    let uploadedCount = 0;
    let uploadedBytes = 0;
    let lastUploadUpdate = 0;

    await runPool(records, UPLOAD_CONCURRENCY, async (rec) => {
      await uploadFileWithRetry(rec.localPath, rec.storageKey, guessContentType(rec.relPath));
      uploadedCount += 1;
      uploadedBytes += rec.sizeBytes;
      const now = Date.now();
      if (now - lastUploadUpdate > 1200 || uploadedCount === records.length) {
        lastUploadUpdate = now;
        const pct = 55 + Math.round((uploadedCount / records.length) * 35);
        void updateJob(job.id, {
          progress_percent: pct,
          files_done: uploadedCount,
          bytes_done: uploadedBytes,
          stage_message: `Uploaded ${uploadedCount} / ${records.length} files (${(uploadedBytes / 1048576).toFixed(1)} MB)...`,
        });
      }
    });

    await updateJob(job.id, {
      status: "generating_manifest",
      progress_percent: 92,
      stage_message: "Updating database index & generating manifest.json...",
    });

    if (job.replace_existing) {
      await supabase
        .from("modpack_files")
        .update({ is_active: false, updated_at: new Date().toISOString() })
        .eq("server_id", job.server_id);
    }

    const nowIso = new Date().toISOString();
    const BATCH_SIZE = 50;
    for (let i = 0; i < records.length; i += BATCH_SIZE) {
      const batch = records.slice(i, i + BATCH_SIZE).map((r) => ({
        server_id: job.server_id,
        file_path: r.relPath,
        category: r.category,
        storage_path: r.storageKey,
        file_url: r.fileUrl,
        sha256: r.sha256,
        size_bytes: r.sizeBytes,
        required: true,
        is_active: true,
        uploaded_by: job.created_by || null,
        updated_at: nowIso,
      }));
      const { error } = await supabase
        .from("modpack_files")
        .upsert(batch, { onConflict: "server_id,file_path" });
      if (error) throw new Error(`DB upsert failed: ${error.message}`);
    }

    const [{ data: srv }, { data: allFiles }] = await Promise.all([
      supabase.from("servers").select("*").eq("id", job.server_id).maybeSingle(),
      supabase
        .from("modpack_files")
        .select("file_path, category, file_url, sha256, size_bytes, required")
        .eq("server_id", job.server_id)
        .eq("is_active", true)
        .order("category", { ascending: true })
        .order("file_path", { ascending: true }),
    ]);

    const nextVersion = job.target_version?.trim()
      ? job.target_version.trim()
      : bumpPatchVersion(srv?.manifest_version || srv?.modpack_version || "1.0.0");

    const manifestFiles = (allFiles || []).map((f) => ({
      path: f.file_path,
      url: f.file_url,
      sha256: f.sha256,
      size: Number(f.size_bytes ?? 0),
      category: f.category || "other",
      required: f.required !== false,
    }));

    const manifestTotalBytes = manifestFiles.reduce((sum, f) => sum + f.size, 0);
    const manifestObj = {
      serverId: job.server_id,
      name: srv?.name || job.server_id,
      modpack: srv?.modpack || job.server_id,
      version: nextVersion,
      modpackVersion: nextVersion,
      mcVersion: srv?.version || "1.21.1",
      loader: normalizeLoader(srv?.modloader),
      loaderVersion: srv?.loader_version || null,
      mainClass: srv?.main_class || null,
      autoConnect: srv?.auto_connect !== false,
      minRamGb: Number(srv?.min_ram_gb ?? 4),
      recRamGb: Number(srv?.rec_ram_gb ?? 6),
      updatedAt: nowIso,
      fileCount: manifestFiles.length,
      totalSizeBytes: manifestTotalBytes,
      files: manifestFiles,
      protectedPaths: PROTECTED_PLAYER_PATHS,
    };

    const manifestKey = `servers/${job.server_id}/manifest.json`;
    await s3.send(
      new PutObjectCommand({
        Bucket: S3_BUCKET,
        Key: manifestKey,
        Body: Buffer.from(JSON.stringify(manifestObj, null, 2), "utf-8"),
        ContentType: "application/json",
        CacheControl: "no-store, max-age=0",
      })
    );

    await supabase
      .from("servers")
      .update({
        manifest_version: nextVersion,
        modpack_version: nextVersion,
        manifest_updated_at: nowIso,
        manifest_file_count: manifestFiles.length,
        manifest_total_bytes: manifestTotalBytes,
        storage_provider: process.env.MODPACK_STORAGE_PROVIDER || "r2",
        updated_at: nowIso,
      })
      .eq("id", job.server_id);

    // Optional cleanup of incoming archive ZIP to save bucket space
    if (job.source_type === "upload" && job.source_key) {
      try {
        await s3.send(new DeleteObjectCommand({ Bucket: S3_BUCKET, Key: job.source_key }));
      } catch {
        // Non-fatal
      }
    }

    await updateJob(job.id, {
      status: "completed",
      progress_percent: 100,
      files_total: records.length,
      files_done: records.length,
      bytes_total: totalBytes,
      bytes_done: totalBytes,
      completed_at: new Date().toISOString(),
      stage_message: `Completed! ${manifestFiles.length} files indexed — manifest v${nextVersion}.`,
    });

    console.log(`[Worker] Completed job ${job.id} (${manifestFiles.length} files, v${nextVersion})`);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`[Worker] Job ${job.id} failed:`, message);
    await updateJob(job.id, {
      status: "failed",
      error_message: message,
      stage_message: `Failed: ${message}`,
      completed_at: new Date().toISOString(),
    });
  } finally {
    await fsp.rm(jobDir, { recursive: true, force: true }).catch(() => {});
  }
}

let isBusy = false;

async function pollOnce() {
  if (isBusy) return;
  const { data: job, error } = await supabase
    .from("modpack_jobs")
    .select("*")
    .eq("status", "queued")
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();

  if (error || !job) return;

  isBusy = true;
  try {
    await processJob(job);
  } finally {
    isBusy = false;
  }
}

const server = http.createServer((req, res) => {
  if (req.method === "GET" && req.url === "/health") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ ok: true, busy: isBusy }));
    return;
  }

  if (req.method === "POST" && req.url === "/trigger") {
    if (WORKER_SECRET) {
      const auth = req.headers.authorization || "";
      if (auth !== `Bearer ${WORKER_SECRET}`) {
        res.writeHead(401, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: "Unauthorized" }));
        return;
      }
    }
    res.writeHead(202, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ ok: true, triggered: true }));
    void pollOnce();
    return;
  }

  res.writeHead(404);
  res.end("Not Found");
});

server.listen(PORT, () => {
  console.log(`[Worker] Hive Modpack Worker listening on :${PORT} (polling every ${POLL_INTERVAL_MS}ms)`);
  setInterval(() => void pollOnce(), POLL_INTERVAL_MS);
  void pollOnce();
});
