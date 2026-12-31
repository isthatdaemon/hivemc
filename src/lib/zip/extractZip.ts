/**
 * Zero-dependency browser-side ZIP / ZIP64 archive extractor using the Web
 * DecompressionStream API (supports Stored=0 and Deflate=8 entries).
 *
 * Fixes the classic Web Streams deadlock by draining ds.readable concurrently
 * with writer.write(), verifies CRC-32 checksums, blocks path traversal,
 * removes macOS/Windows junk, strips a single redundant top-level folder,
 * and skips protected player-local files.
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
  crc32: number;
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

// Precomputed CRC-32 lookup table (IEEE 802.3)
const CRC32_TABLE = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let j = 0; j < 8; j++) {
    c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  CRC32_TABLE[i] = c >>> 0;
}

export function computeCrc32(data: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < data.length; i++) {
    crc = CRC32_TABLE[(crc ^ data[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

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

/**
 * Deadlock-free deflate-raw decompression:
 * Always consumes `ds.readable` CONCURRENTLY with writing to `ds.writable`
 * so large mod JARs (>64 KB) never stall on stream backpressure.
 */
async function inflateRaw(compressed: Uint8Array): Promise<Uint8Array> {
  if (typeof DecompressionStream === "undefined") {
    throw new Error(
      "Your browser does not support native ZIP decompression. Please use a recent Chrome, Edge, or Firefox."
    );
  }
  const ds = new DecompressionStream("deflate-raw");
  const writer = ds.writable.getWriter();

  // Start draining readable side BEFORE writing to prevent backpressure deadlock
  const readPromise = new Response(ds.readable).arrayBuffer();

  const writePromise = (async () => {
    const CHUNK = 64 * 1024;
    for (let offset = 0; offset < compressed.length; offset += CHUNK) {
      const slice = compressed.subarray(offset, Math.min(offset + CHUNK, compressed.length));
      await writer.write(new Uint8Array(slice));
    }
    await writer.close();
  })();

  const [, outBuf] = await Promise.all([writePromise, readPromise]);
  return new Uint8Array(outBuf);
}

function findEndOfCentralDirectory(view: DataView, bytes: Uint8Array): number {
  const maxSearch = Math.min(bytes.length, 65557);
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - maxSearch); i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      return i;
    }
  }
  throw new Error("Invalid ZIP archive: End of Central Directory signature not found.");
}

function readZip64Extra(
  view: DataView,
  extraOffset: number,
  extraLen: number,
  needUncomp: boolean,
  needComp: boolean,
  needOffset: boolean
): { uncompressedSize?: number; compressedSize?: number; localHeaderOffset?: number } {
  const out: { uncompressedSize?: number; compressedSize?: number; localHeaderOffset?: number } = {};
  let p = extraOffset;
  const end = extraOffset + extraLen;
  while (p + 4 <= end) {
    const headerId = view.getUint16(p, true);
    const dataSize = view.getUint16(p + 2, true);
    if (headerId === 0x0001) {
      let fp = p + 4;
      if (needUncomp && fp + 8 <= p + 4 + dataSize) {
        out.uncompressedSize = Number(view.getBigUint64(fp, true));
        fp += 8;
      }
      if (needComp && fp + 8 <= p + 4 + dataSize) {
        out.compressedSize = Number(view.getBigUint64(fp, true));
        fp += 8;
      }
      if (needOffset && fp + 8 <= p + 4 + dataSize) {
        out.localHeaderOffset = Number(view.getBigUint64(fp, true));
      }
      break;
    }
    p += 4 + dataSize;
  }
  return out;
}

export async function extractModpackZip(
  file: File,
  onProgress?: (current: number, total: number, filename: string) => void
): Promise<{ files: ExtractedZipFile[]; skippedProtected: string[]; strippedRoot: string | null }> {
  if (!file || file.size === 0) {
    throw new Error("The selected ZIP file is empty.");
  }

  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);
  const decoder = new TextDecoder("utf-8");

  const eocdOffset = findEndOfCentralDirectory(view, bytes);
  let entryCount = view.getUint16(eocdOffset + 10, true);
  let cdOffset = view.getUint32(eocdOffset + 16, true);

  // Support ZIP64 End of Central Directory locator
  if (entryCount === 0xffff || cdOffset === 0xffffffff) {
    const locOffset = eocdOffset - 20;
    if (locOffset >= 0 && view.getUint32(locOffset, true) === 0x07064b50) {
      const z64EocdOffset = Number(view.getBigUint64(locOffset + 8, true));
      if (view.getUint32(z64EocdOffset, true) === 0x06064b50) {
        entryCount = Number(view.getBigUint64(z64EocdOffset + 32, true));
        cdOffset = Number(view.getBigUint64(z64EocdOffset + 48, true));
      }
    }
  }

  interface RawEntry {
    rawName: string;
    method: number;
    crc32: number;
    compressedSize: number;
    uncompressedSize: number;
    localHeaderOffset: number;
  }

  const rawEntries: RawEntry[] = [];
  let ptr = cdOffset;
  for (let i = 0; i < entryCount; i++) {
    if (ptr + 46 > bytes.length || view.getUint32(ptr, true) !== 0x02014b50) {
      throw new Error(`Corrupted ZIP Central Directory header at entry #${i + 1}.`);
    }
    const method = view.getUint16(ptr + 10, true);
    const crc32 = view.getUint32(ptr + 16, true);
    let compressedSize = view.getUint32(ptr + 20, true);
    let uncompressedSize = view.getUint32(ptr + 24, true);
    const nameLen = view.getUint16(ptr + 28, true);
    const extraLen = view.getUint16(ptr + 30, true);
    const commentLen = view.getUint16(ptr + 32, true);
    let localHeaderOffset = view.getUint32(ptr + 42, true);

    const rawName = decoder.decode(bytes.subarray(ptr + 46, ptr + 46 + nameLen));
    const extraOffset = ptr + 46 + nameLen;

    if (
      compressedSize === 0xffffffff ||
      uncompressedSize === 0xffffffff ||
      localHeaderOffset === 0xffffffff
    ) {
      const z64 = readZip64Extra(
        view,
        extraOffset,
        extraLen,
        uncompressedSize === 0xffffffff,
        compressedSize === 0xffffffff,
        localHeaderOffset === 0xffffffff
      );
      if (z64.uncompressedSize !== undefined) uncompressedSize = z64.uncompressedSize;
      if (z64.compressedSize !== undefined) compressedSize = z64.compressedSize;
      if (z64.localHeaderOffset !== undefined) localHeaderOffset = z64.localHeaderOffset;
    }

    ptr += 46 + nameLen + extraLen + commentLen;

    const cleanName = sanitizeZipPath(rawName);
    if (!cleanName) continue;
    rawEntries.push({
      rawName: cleanName,
      method,
      crc32,
      compressedSize,
      uncompressedSize,
      localHeaderOffset,
    });
  }

  if (rawEntries.length === 0) {
    throw new Error("The ZIP archive contains no extractable files.");
  }

  // Strip a single redundant top-level wrapper folder if present
  const knownRoots = new Set([
    "mods",
    "config",
    "defaultconfigs",
    "resourcepacks",
    "shaderpacks",
    "libraries",
    "assets",
    "kubejs",
    "scripts",
  ]);
  const topSegments = new Set(rawEntries.map((e) => e.rawName.split("/")[0]));
  const strippedRoot =
    topSegments.size === 1 &&
    rawEntries.every((e) => e.rawName.includes("/")) &&
    !knownRoots.has([...topSegments][0].toLowerCase())
      ? `${[...topSegments][0]}/`
      : null;

  const files: ExtractedZipFile[] = [];
  const skippedProtected: string[] = [];

  for (let i = 0; i < rawEntries.length; i++) {
    const entry = rawEntries[i];
    const relPath = strippedRoot ? entry.rawName.slice(strippedRoot.length) : entry.rawName;
    if (!relPath) continue;

    onProgress?.(i + 1, rawEntries.length, relPath);

    const lower = relPath.toLowerCase();
    if (PROTECTED_PLAYER_PREFIXES.some((p) => lower === p || lower.startsWith(p))) {
      skippedProtected.push(relPath);
      continue;
    }

    const lh = entry.localHeaderOffset;
    if (lh + 30 > bytes.length || view.getUint32(lh, true) !== 0x04034b50) {
      throw new Error(`Corrupted local file header for "${relPath}".`);
    }
    const lhNameLen = view.getUint16(lh + 26, true);
    const lhExtraLen = view.getUint16(lh + 28, true);
    const dataStart = lh + 30 + lhNameLen + lhExtraLen;
    if (dataStart + entry.compressedSize > bytes.length) {
      throw new Error(`Truncated ZIP entry data for "${relPath}".`);
    }

    const compressedSlice = bytes.subarray(dataStart, dataStart + entry.compressedSize);

    let extracted: Uint8Array;
    if (entry.method === 0) {
      extracted = new Uint8Array(compressedSlice);
    } else if (entry.method === 8) {
      try {
        extracted = await inflateRaw(compressedSlice);
      } catch (err) {
        throw new Error(
          `Failed to decompress "${relPath}": ${err instanceof Error ? err.message : String(err)}`
        );
      }
    } else {
      throw new Error(
        `Unsupported ZIP compression method (${entry.method}) for "${relPath}". Re-zip using standard Deflate or Store.`
      );
    }

    if (entry.crc32 !== 0) {
      const actualCrc = computeCrc32(extracted);
      if (actualCrc !== entry.crc32) {
        throw new Error(
          `CRC-32 checksum mismatch for "${relPath}" (expected ${entry.crc32.toString(16)}, got ${actualCrc.toString(16)}). Archive may be corrupted.`
        );
      }
    }

    files.push({
      relativePath: relPath,
      category: classifyPath(relPath),
      data: extracted,
      sizeBytes: extracted.length,
      crc32: entry.crc32,
    });
  }

  return { files, skippedProtected, strippedRoot };
}
