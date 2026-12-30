/**
 * Zero-dependency browser-side ZIP archive extractor using the Web
 * DecompressionStream API (supports Stored=0 and Deflate=8 entries).
 * Automatically validates paths, removes macOS junk, strips a single
 * redundant top-level wrapper folder, and classifies modpack categories.
 */

export type ExtractedModpackCategory =
  | "mod"
  | "config"
  | "resourcepack"
  | "shaderpack"
  | "library"
  | "asset"
  | "other";

export interface ExtractedZipFile {
  relativePath: string;
  category: ExtractedModpackCategory;
  data: Uint8Array;
  sizeBytes: number;
}

const IGNORED_PATTERNS = [
  /^__MACOSX\//i,
  /\/\.DS_Store$/i,
  /^\.DS_Store$/i,
  /\/Thumbs\.db$/i,
  /^Thumbs\.db$/i,
];

const PROTECTED_PLAYER_PREFIXES = [
  "options.txt",
  "optionsof.txt",
  "optionsshaders.txt",
  "servers.dat",
  "screenshots/",
  "saves/",
  "logs/",
  "crash-reports/",
  "config/jei/bookmarks.ini",
  "journeymap/data/",
  "xaero/",
];

function classifyPath(relPath: string): ExtractedModpackCategory {
  const lower = relPath.toLowerCase();
  if (lower.startsWith("mods/")) return "mod";
  if (lower.startsWith("config/") || lower.startsWith("defaultconfigs/")) return "config";
  if (lower.startsWith("resourcepacks/")) return "resourcepack";
  if (lower.startsWith("shaderpacks/")) return "shaderpack";
  if (lower.startsWith("libraries/")) return "library";
  if (lower.startsWith("assets/")) return "asset";
  return "other";
}

function sanitizeZipPath(rawName: string): string | null {
  const normalized = rawName.replace(/\\/g, "/").replace(/^\/+/, "");
  if (!normalized || normalized.endsWith("/")) return null;
  if (IGNORED_PATTERNS.some((re) => re.test(normalized))) return null;

  const segments = normalized.split("/");
  if (segments.some((s) => s === "..")) {
    throw new Error(`Unsafe path detected in ZIP archive: ${rawName}`);
  }
  const clean = segments.filter((s) => s && s !== ".").join("/");
  return clean || null;
}

async function inflateRaw(compressed: Uint8Array): Promise<Uint8Array> {
  if (typeof DecompressionStream === "undefined") {
    throw new Error("Your browser does not support native ZIP decompression (DecompressionStream).");
  }
  const copy = new Uint8Array(compressed);
  const ds = new DecompressionStream("deflate-raw");
  const writer = ds.writable.getWriter();
  await writer.write(copy);
  await writer.close();

  const reader = ds.readable.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      chunks.push(value);
      total += value.length;
    }
  }
  const out = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.length;
  }
  return out;
}

function findEndOfCentralDirectory(view: DataView, bytes: Uint8Array): number {
  const maxSearch = Math.min(bytes.length, 65557);
  for (let i = bytes.length - 22; i >= bytes.length - maxSearch; i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      return i;
    }
  }
  throw new Error("Invalid ZIP archive: End of Central Directory signature not found.");
}

export async function extractModpackZip(
  file: File,
  onProgress?: (current: number, total: number, filename: string) => void
): Promise<{ files: ExtractedZipFile[]; skippedProtected: string[] }> {
  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);
  const decoder = new TextDecoder("utf-8");

  const eocdOffset = findEndOfCentralDirectory(view, bytes);
  const entryCount = view.getUint16(eocdOffset + 10, true);
  const cdOffset = view.getUint32(eocdOffset + 16, true);

  interface RawEntry {
    rawName: string;
    method: number;
    compressedSize: number;
    uncompressedSize: number;
    localHeaderOffset: number;
  }

  const rawEntries: RawEntry[] = [];
  let ptr = cdOffset;
  for (let i = 0; i < entryCount; i++) {
    if (view.getUint32(ptr, true) !== 0x02014b50) {
      throw new Error("Corrupted ZIP Central Directory header.");
    }
    const method = view.getUint16(ptr + 10, true);
    const compressedSize = view.getUint32(ptr + 20, true);
    const uncompressedSize = view.getUint32(ptr + 24, true);
    const nameLen = view.getUint16(ptr + 28, true);
    const extraLen = view.getUint16(ptr + 30, true);
    const commentLen = view.getUint16(ptr + 32, true);
    const localHeaderOffset = view.getUint32(ptr + 42, true);
    const rawName = decoder.decode(bytes.subarray(ptr + 46, ptr + 46 + nameLen));
    ptr += 46 + nameLen + extraLen + commentLen;

    const cleanName = sanitizeZipPath(rawName);
    if (!cleanName) continue;
    rawEntries.push({
      rawName: cleanName,
      method,
      compressedSize,
      uncompressedSize,
      localHeaderOffset,
    });
  }

  // Strip single redundant top-level folder if ALL entries share the same root (e.g. "MyPack/mods/..." -> "mods/...")
  const knownRoots = new Set(["mods", "config", "defaultconfigs", "resourcepacks", "shaderpacks", "libraries", "assets", "kubejs", "scripts"]);
  const topSegments = new Set(rawEntries.map((e) => e.rawName.split("/")[0]));
  const stripRoot =
    topSegments.size === 1 &&
    rawEntries.every((e) => e.rawName.includes("/")) &&
    !knownRoots.has([...topSegments][0].toLowerCase())
      ? `${[...topSegments][0]}/`
      : null;

  const files: ExtractedZipFile[] = [];
  const skippedProtected: string[] = [];

  for (let i = 0; i < rawEntries.length; i++) {
    const entry = rawEntries[i];
    const relPath = stripRoot ? entry.rawName.slice(stripRoot.length) : entry.rawName;
    if (!relPath) continue;

    onProgress?.(i + 1, rawEntries.length, relPath);

    const lower = relPath.toLowerCase();
    if (PROTECTED_PLAYER_PREFIXES.some((p) => lower === p || lower.startsWith(p))) {
      skippedProtected.push(relPath);
      continue;
    }

    const lh = entry.localHeaderOffset;
    if (view.getUint32(lh, true) !== 0x04034b50) {
      throw new Error(`Corrupted local header for ${relPath}`);
    }
    const lhNameLen = view.getUint16(lh + 26, true);
    const lhExtraLen = view.getUint16(lh + 28, true);
    const dataStart = lh + 30 + lhNameLen + lhExtraLen;
    const compressedSlice = bytes.subarray(dataStart, dataStart + entry.compressedSize);

    let extracted: Uint8Array;
    if (entry.method === 0) {
      extracted = new Uint8Array(compressedSlice);
    } else if (entry.method === 8) {
      extracted = await inflateRaw(compressedSlice);
    } else {
      throw new Error(`Unsupported ZIP compression method (${entry.method}) for ${relPath}`);
    }

    files.push({
      relativePath: relPath,
      category: classifyPath(relPath),
      data: extracted,
      sizeBytes: extracted.length,
    });
  }

  return { files, skippedProtected };
}
