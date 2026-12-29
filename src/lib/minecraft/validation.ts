import crypto from "crypto";

export const MINECRAFT_NICKNAME_REGEX = /^[A-Za-z0-9_]{3,16}$/;

export const RESERVED_NICKNAMES = new Set([
  "admin",
  "administrator",
  "owner",
  "staff",
  "moderator",
  "mod",
  "helper",
  "support",
  "system",
  "server",
  "console",
  "hive",
  "hivemodded",
  "hivemc",
  "mojang",
  "minecraft",
  "notch",
  "jeb",
  "root",
  "null",
  "undefined",
]);

export interface NicknameValidationResult {
  valid: boolean;
  code?: "INVALID_LENGTH" | "INVALID_CHARACTERS" | "RESERVED";
  normalized: string;
}

export function validateMinecraftNickname(raw: string): NicknameValidationResult {
  const normalized = (raw ?? "").trim();
  if (normalized.length < 3 || normalized.length > 16) {
    return { valid: false, code: "INVALID_LENGTH", normalized };
  }
  if (!MINECRAFT_NICKNAME_REGEX.test(normalized)) {
    return { valid: false, code: "INVALID_CHARACTERS", normalized };
  }
  if (RESERVED_NICKNAMES.has(normalized.toLowerCase())) {
    return { valid: false, code: "RESERVED", normalized };
  }
  return { valid: true, normalized };
}

export interface PasswordStrength {
  score: 0 | 1 | 2 | 3 | 4;
  label: "weak" | "fair" | "good" | "strong";
}

export function evaluatePasswordStrength(password: string): PasswordStrength {
  if (!password) return { score: 0, label: "weak" };
  let points = 0;
  if (password.length >= 8) points++;
  if (password.length >= 12) points++;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) points++;
  if (/\d/.test(password)) points++;
  if (/[^A-Za-z0-9]/.test(password)) points++;

  const score = Math.min(4, Math.max(1, Math.round((points / 5) * 4))) as 1 | 2 | 3 | 4;
  const label = score <= 1 ? "weak" : score === 2 ? "fair" : score === 3 ? "good" : "strong";
  return { score, label };
}

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const IHDR_TYPE = Buffer.from("IHDR", "ascii");

export interface PngInspectionResult {
  valid: boolean;
  width?: number;
  height?: number;
  sha256?: string;
  error?: "EMPTY_FILE" | "TOO_LARGE" | "INVALID_PNG_SIGNATURE" | "INVALID_IHDR" | "INVALID_DIMENSIONS";
}

/**
 * Validates actual PNG binary content by inspecting magic bytes and the IHDR chunk.
 * Never trusts client-supplied Content-Type or filename extension.
 */
export function validateMinecraftPng(
  buffer: Uint8Array | Buffer,
  kind: "skin" | "cape",
  maxBytes = 1024 * 1024
): PngInspectionResult {
  const buf = Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer);
  if (buf.length === 0) return { valid: false, error: "EMPTY_FILE" };
  if (buf.length > maxBytes) return { valid: false, error: "TOO_LARGE" };
  if (buf.length < 24 || !buf.subarray(0, 8).equals(PNG_SIGNATURE)) {
    return { valid: false, error: "INVALID_PNG_SIGNATURE" };
  }
  if (!buf.subarray(12, 16).equals(IHDR_TYPE)) {
    return { valid: false, error: "INVALID_IHDR" };
  }

  const width = buf.readUInt32BE(16);
  const height = buf.readUInt32BE(20);

  const validSkin = width === 64 && (height === 64 || height === 32);
  const validCape = width === 64 && height === 32;

  if ((kind === "skin" && !validSkin) || (kind === "cape" && !validCape)) {
    return { valid: false, width, height, error: "INVALID_DIMENSIONS" };
  }

  const sha256 = crypto.createHash("sha256").update(buf).digest("hex");
  return { valid: true, width, height, sha256 };
}

/**
 * Generates a deterministic Minecraft-compatible UUID v3 from a stable seed (auth.user.id).
 * Matches the SQL helper public.generate_player_uuid().
 */
export function generateDeterministicPlayerUuid(seed: string): string {
  const hash = crypto.createHash("md5").update(`HiveModdedMC:${seed.toLowerCase()}`).digest("hex");
  return `${hash.slice(0, 8)}-${hash.slice(8, 12)}-3${hash.slice(13, 16)}-a${hash.slice(17, 20)}-${hash.slice(20, 32)}`;
}
