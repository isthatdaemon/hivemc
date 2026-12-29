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

async function getSigningKey() {
  const { privateKey } = getLauncherSigningKeys();
  if (privateKey) {
    return { key: await importPKCS8(privateKey, "EdDSA"), alg: "EdDSA" as const };
  }
  const secret = process.env.SUPABASE_SECRET_KEY || "dev-only-insecure-fallback-change-me";
  return { key: new TextEncoder().encode(secret), alg: "HS256" as const };
}

async function getVerifyKey() {
  const { publicKey } = getLauncherSigningKeys();
  if (publicKey) {
    return { key: await importSPKI(publicKey, "EdDSA"), alg: "EdDSA" as const };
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
