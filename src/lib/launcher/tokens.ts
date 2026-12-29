import crypto from "crypto";
import { SignJWT, jwtVerify, importPKCS8, importSPKI } from "jose";
import { getLauncherSigningKeys } from "@/lib/env";

export const ACCESS_TOKEN_TTL_SECONDS = 15 * 60; // 15 minutes
export const REFRESH_TOKEN_TTL_DAYS = 14;
export const GAME_SESSION_TTL_SECONDS = 120; // 2 minutes to complete server handshake

export interface LauncherAccessClaims {
  sub: string; // Supabase auth user id
  player_uuid: string; // Permanent Minecraft UUID
  username: string;
  sid: string; // launcher_sessions.id
  typ: "launcher_access";
}

export function generateOpaqueToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString("base64url");
}

export function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

function normalizePem(raw: string | null): string | null {
  if (!raw) return null;
  const cleaned = raw
    .trim()
    .replace(/^["']|["']$/g, "")
    .replace(/\\n/g, "\n")
    .replace(/\r\n/g, "\n")
    .trim();
  return cleaned || null;
}

async function getSigningKey() {
  const { privateKey } = getLauncherSigningKeys();
  const normalized = normalizePem(privateKey);
  if (normalized && normalized.includes("BEGIN PRIVATE KEY")) {
    try {
      return { key: await importPKCS8(normalized, "EdDSA"), alg: "EdDSA" as const };
    } catch (err) {
      console.warn(
        "[launcher/tokens] Invalid PKCS#8 LAUNCHER_SIGNING_PRIVATE_KEY, falling back to HS256:",
        err instanceof Error ? err.message : err
      );
    }
  }
  const secret = process.env.SUPABASE_SECRET_KEY || "dev-only-insecure-fallback-change-me";
  return { key: new TextEncoder().encode(secret), alg: "HS256" as const };
}

async function getVerifyKey() {
  const { publicKey } = getLauncherSigningKeys();
  const normalized = normalizePem(publicKey);
  if (normalized && normalized.includes("BEGIN PUBLIC KEY")) {
    try {
      return { key: await importSPKI(normalized, "EdDSA"), alg: "EdDSA" as const };
    } catch (err) {
      console.warn(
        "[launcher/tokens] Invalid SPKI LAUNCHER_SIGNING_PUBLIC_KEY, falling back to HS256:",
        err instanceof Error ? err.message : err
      );
    }
  }
  const secret = process.env.SUPABASE_SECRET_KEY || "dev-only-insecure-fallback-change-me";
  return { key: new TextEncoder().encode(secret), alg: "HS256" as const };
}

export async function signLauncherAccessToken(
  claims: Omit<LauncherAccessClaims, "typ">
): Promise<{ token: string; expiresIn: number }> {
  const { key, alg } = await getSigningKey();
  const token = await new SignJWT({ ...claims, typ: "launcher_access" })
    .setProtectedHeader({ alg })
    .setIssuer("hive-modded-mc")
    .setAudience("hive-launcher")
    .setIssuedAt()
    .setExpirationTime(`${ACCESS_TOKEN_TTL_SECONDS}s`)
    .sign(key);

  return { token, expiresIn: ACCESS_TOKEN_TTL_SECONDS };
}

export async function verifyLauncherAccessToken(
  token: string
): Promise<LauncherAccessClaims | null> {
  try {
    const { key, alg } = await getVerifyKey();
    const { payload } = await jwtVerify(token, key, {
      algorithms: [alg],
      issuer: "hive-modded-mc",
      audience: "hive-launcher",
    });
    if (payload.typ !== "launcher_access" || !payload.sub || !payload.player_uuid) {
      return null;
    }
    return {
      sub: String(payload.sub),
      player_uuid: String(payload.player_uuid),
      username: String(payload.username),
      sid: String(payload.sid),
      typ: "launcher_access",
    };
  } catch {
    return null;
  }
}
