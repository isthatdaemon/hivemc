"use server";

import crypto from "crypto";
import { isSupabaseConfigured } from "@/lib/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { validateMinecraftPng } from "@/lib/minecraft/validation";
import type { ActionResult } from "./auth";

export async function uploadSkinAction(
  formData: FormData
): Promise<ActionResult<{ id: string; url: string; model: "classic" | "slim" }>> {
  const file = formData.get("file");
  const model = formData.get("model") === "slim" ? "slim" : "classic";
  const name = String(formData.get("name") || "Custom Skin").slice(0, 40);

  if (!(file instanceof File)) {
    return { ok: false, code: "FILE_REQUIRED" };
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const inspection = validateMinecraftPng(buffer, "skin");
  if (!inspection.valid || !inspection.width || !inspection.height || !inspection.sha256) {
    return { ok: false, code: inspection.error || "INVALID_SKIN_PNG" };
  }

  if (!isSupabaseConfigured()) {
    return { ok: false, code: "BACKEND_NOT_CONFIGURED" };
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, code: "BACKEND_NOT_CONFIGURED" };

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, code: "UNAUTHORIZED" };

  const admin = createSupabaseAdminClient();
  const { data: profile } = await admin
    .from("profiles")
    .select("player_uuid")
    .eq("id", user.id)
    .single();

  if (!profile) return { ok: false, code: "PROFILE_NOT_FOUND" };

  const skinId = crypto.randomUUID();
  const storagePath = `${profile.player_uuid}/${skinId}.png`;

  const { error: uploadErr } = await admin.storage
    .from("skins")
    .upload(storagePath, buffer, { contentType: "image/png", upsert: false });

  if (uploadErr) return { ok: false, code: "UPLOAD_FAILED", message: uploadErr.message };

  const { error: dbErr } = await admin.from("player_skins").insert({
    id: skinId,
    user_id: user.id,
    player_uuid: profile.player_uuid,
    name,
    storage_path: storagePath,
    model,
    width: inspection.width,
    height: inspection.height,
    file_size_bytes: buffer.length,
    sha256_hash: inspection.sha256,
    is_active: false,
  });

  if (dbErr) {
    await admin.storage.from("skins").remove([storagePath]);
    return { ok: false, code: "DB_INSERT_FAILED", message: dbErr.message };
  }

  await supabase.rpc("equip_player_skin", { p_skin_id: skinId });
  const { data: pub } = admin.storage.from("skins").getPublicUrl(storagePath);

  return { ok: true, data: { id: skinId, url: pub.publicUrl, model } };
}

export async function equipSkinAction(skinId: string | null): Promise<ActionResult> {
  if (!isSupabaseConfigured()) return { ok: false, code: "BACKEND_NOT_CONFIGURED" };
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, code: "BACKEND_NOT_CONFIGURED" };

  const { data, error } = await supabase.rpc("equip_player_skin", { p_skin_id: skinId });
  if (error || !data?.ok) return { ok: false, code: data?.code || "EQUIP_FAILED" };
  return { ok: true };
}

export async function deleteSkinAction(skinId: string): Promise<ActionResult> {
  if (!isSupabaseConfigured()) return { ok: false, code: "BACKEND_NOT_CONFIGURED" };
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, code: "BACKEND_NOT_CONFIGURED" };

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, code: "UNAUTHORIZED" };

  const { data: skin } = await supabase
    .from("player_skins")
    .select("storage_path")
    .eq("id", skinId)
    .eq("user_id", user.id)
    .single();

  if (!skin) return { ok: false, code: "SKIN_NOT_FOUND" };

  const admin = createSupabaseAdminClient();
  await admin.storage.from("skins").remove([skin.storage_path]);
  await supabase.from("player_skins").delete().eq("id", skinId).eq("user_id", user.id);

  return { ok: true };
}

export async function equipCapeAction(capeId: string | null): Promise<ActionResult> {
  if (!isSupabaseConfigured()) return { ok: false, code: "BACKEND_NOT_CONFIGURED" };
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, code: "BACKEND_NOT_CONFIGURED" };

  const { data, error } = await supabase.rpc("equip_player_cape", { p_cape_id: capeId });
  if (error || !data?.ok) return { ok: false, code: data?.code || "CAPE_EQUIP_FAILED" };
  return { ok: true };
}

export async function uploadCustomCapeAction(
  formData: FormData
): Promise<ActionResult<{ url: string }>> {
  const file = formData.get("file");
  const name = String(formData.get("name") || "Custom Cape").slice(0, 40);
  if (!(file instanceof File)) return { ok: false, code: "FILE_REQUIRED" };

  const buffer = Buffer.from(await file.arrayBuffer());
  const inspection = validateMinecraftPng(buffer, "cape");
  if (!inspection.valid) return { ok: false, code: inspection.error || "INVALID_CAPE_PNG" };

  if (!isSupabaseConfigured()) return { ok: false, code: "BACKEND_NOT_CONFIGURED" };
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, code: "BACKEND_NOT_CONFIGURED" };

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, code: "UNAUTHORIZED" };

  const admin = createSupabaseAdminClient();
  const { data: ranks } = await admin
    .from("player_ranks")
    .select("ranks(can_upload_custom_cape)")
    .eq("user_id", user.id)
    .eq("is_active", true);

  const allowed = (ranks || []).some((r) => {
    const row = Array.isArray(r.ranks) ? r.ranks[0] : r.ranks;
    return Boolean(row?.can_upload_custom_cape);
  });
  if (!allowed) return { ok: false, code: "RANK_REQUIRED_FOR_CUSTOM_CAPE" };

  const { data: profile } = await admin
    .from("profiles")
    .select("player_uuid")
    .eq("id", user.id)
    .single();
  if (!profile) return { ok: false, code: "PROFILE_NOT_FOUND" };

  const capeId = crypto.randomUUID();
  const storagePath = `${profile.player_uuid}/${capeId}.png`;
  const { error: uploadErr } = await admin.storage
    .from("custom-capes")
    .upload(storagePath, buffer, { contentType: "image/png", upsert: false });

  if (uploadErr) return { ok: false, code: "UPLOAD_FAILED", message: uploadErr.message };

  await admin.from("player_capes").update({ is_equipped: false }).eq("user_id", user.id);
  await admin.from("player_capes").insert({
    user_id: user.id,
    player_uuid: profile.player_uuid,
    is_custom: true,
    custom_storage_path: storagePath,
    custom_name: name,
    is_equipped: true,
  });

  const { data: pub } = admin.storage.from("custom-capes").getPublicUrl(storagePath);
  return { ok: true, data: { url: pub.publicUrl } };
}
