import crypto from "crypto";
import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getPublicEnv } from "@/lib/env";

export function stripDashes(uuid: string): string {
  return uuid.replace(/-/g, "").toLowerCase();
}

export function addDashes(uuid32: string): string {
  const clean = stripDashes(uuid32);
  if (clean.length !== 32) return uuid32;
  return `${clean.slice(0, 8)}-${clean.slice(8, 12)}-${clean.slice(12, 16)}-${clean.slice(16, 20)}-${clean.slice(20)}`;
}

export function yggError(status: number, error: string, errorMessage: string) {
  return NextResponse.json({ error, errorMessage }, { status });
}

function normalizePem(raw: string | undefined): string | null {
  if (!raw) return null;
  const cleaned = raw
    .trim()
    .replace(/^["']|["']$/g, "")
    .replace(/\\n/g, "\n")
    .replace(/\r\n/g, "\n")
    .trim();
  return cleaned || null;
}

// Lazy in-memory RSA fallback keypair (used ONLY if YGGDRASIL_PRIVATE_KEY isn't set yet)
let fallbackPair: { publicKey: string; privateKey: string } | null = null;

export function getYggdrasilKeypair(): { publicKey: string; privateKey: string; isConfigured: boolean } {
  const priv = normalizePem(process.env.YGGDRASIL_PRIVATE_KEY);
  const pub = normalizePem(process.env.YGGDRASIL_PUBLIC_KEY);

  if (priv && pub && priv.includes("PRIVATE KEY") && pub.includes("PUBLIC KEY")) {
    return { publicKey: pub, privateKey: priv, isConfigured: true };
  }

  if (!fallbackPair) {
    console.warn(
      "[yggdrasil] YGGDRASIL_PRIVATE_KEY / YGGDRASIL_PUBLIC_KEY not configured — using ephemeral RSA-2048 keypair. Set persistent PEM keys in Vercel env vars for production."
    );
    const pair = crypto.generateKeyPairSync("rsa", {
      modulusLength: 2048,
      publicKeyEncoding: { type: "spki", format: "pem" },
      privateKeyEncoding: { type: "pkcs8", format: "pem" },
    });
    fallbackPair = pair;
  }

  return { ...fallbackPair, isConfigured: false };
}

export function getSkinDomains(): string[] {
  const domains = new Set<string>(["hivemmc.vercel.app"]);
  const { supabaseUrl, siteUrl } = getPublicEnv();

  for (const raw of [supabaseUrl, siteUrl]) {
    try {
      if (raw) domains.add(new URL(raw).hostname);
    } catch {
      // Ignore malformed URLs
    }
  }

  const extra = process.env.YGGDRASIL_SKIN_DOMAINS;
  if (extra) {
    for (const d of extra.split(",")) {
      const trimmed = d.trim();
      if (trimmed) domains.add(trimmed);
    }
  }

  return Array.from(domains);
}

export interface YggdrasilProperty {
  name: string;
  value: string;
  signature?: string;
}

export interface YggdrasilProfile {
  id: string; // 32-char UUID without dashes
  name: string;
  properties: YggdrasilProperty[];
}

export async function buildYggdrasilProfileByUserId(
  userId: string,
  includeSignature: boolean
): Promise<YggdrasilProfile | null> {
  const admin = createSupabaseAdminClient();
  const { siteUrl } = getPublicEnv();

  const { data: profile } = await admin
    .from("profiles")
    .select("id, player_uuid, username, account_status")
    .eq("id", userId)
    .single();

  if (!profile) return null;

  const [{ data: skin }, { data: equippedCape }] = await Promise.all([
    admin
      .from("player_skins")
      .select("storage_path, model")
      .eq("user_id", userId)
      .eq("is_active", true)
      .single(),
    admin
      .from("player_capes")
      .select("is_custom, custom_storage_path, capes(storage_path)")
      .eq("user_id", userId)
      .eq("is_equipped", true)
      .single(),
  ]);

  const skinUrl = skin?.storage_path
    ? admin.storage.from("skins").getPublicUrl(skin.storage_path).data.publicUrl
    : `${siteUrl.replace(/\/+$/, "")}/images/default-skin.png`;

  const textures: Record<string, unknown> = {
    SKIN: {
      url: skinUrl,
      ...(skin?.model === "slim" ? { metadata: { model: "slim" } } : {}),
    },
  };

  if (equippedCape) {
    const capeRow = Array.isArray(equippedCape.capes)
      ? equippedCape.capes[0]
      : equippedCape.capes;
    const bucket = equippedCape.is_custom ? "custom-capes" : "capes";
    const storagePath = equippedCape.is_custom
      ? equippedCape.custom_storage_path
      : capeRow?.storage_path;
    if (storagePath) {
      textures.CAPE = {
        url: admin.storage.from(bucket).getPublicUrl(storagePath).data.publicUrl,
      };
    }
  }

  const profileId = stripDashes(profile.player_uuid);
  const payloadJson = JSON.stringify({
    timestamp: Date.now(),
    profileId,
    profileName: profile.username,
    textures,
  });
  const value = Buffer.from(payloadJson, "utf-8").toString("base64");

  const property: YggdrasilProperty = { name: "textures", value };
  if (includeSignature) {
    const { privateKey } = getYggdrasilKeypair();
    const signer = crypto.createSign("RSA-SHA1");
    signer.update(value);
    signer.end();
    property.signature = signer.sign(privateKey, "base64");
  }

  return {
    id: profileId,
    name: profile.username,
    properties: [property],
  };
}
