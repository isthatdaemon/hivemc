"use server";

import crypto from "crypto";
import { isSupabaseConfigured } from "@/lib/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { validateMinecraftPng } from "@/lib/minecraft/validation";
import type { ActionResult } from "./auth";

export async function uploadSkinAction(
  formData: FormData
): Promise<ActionResult<{ id: string; url: string; model: "classic" | "slim"; name: string; date: string }>> {
  const file = formData.get("file");
  const model: "classic" | "slim" = formData.get("model") === "slim" ? "slim" : "classic";
  const name = String(formData.get("name") || "Custom Skin").trim().slice(0, 40) || "Custom Skin";

  if (!(file instanceof File)) {
    return { ok: false, code: "FILE_REQUIRED", message: "Please select a PNG file." };
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const inspection = validateMinecraftPng(buffer, "skin");
  if (!inspection.valid || !inspection.width || !inspection.height || !inspection.sha256) {
    return {
      ok: false,
      code: inspection.error || "INVALID_SKIN_PNG",
      message: "Skin must be a valid 64×64 or 64×32 PNG image (max 1 MB).",
    };
  }

  if (!isSupabaseConfigured()) {
    return { ok: false, code: "BACKEND_NOT_CONFIGURED", message: "Supabase is not configured." };
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, code: "BACKEND_NOT_CONFIGURED" };

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, code: "UNAUTHORIZED", message: "Please sign in first." };

  const admin = createSupabaseAdminClient();
  const { data: profile } = await admin
    .from("profiles")
    .select("player_uuid")
    .eq("id", user.id)
    .single();

  if (!profile) return { ok: false, code: "PROFILE_NOT_FOUND", message: "Player profile not found." };

  const skinId = crypto.randomUUID();
  const storagePath = `${profile.player_uuid}/${skinId}.png`;

  const { error: uploadErr } = await admin.storage
    .from("skins")
    .upload(storagePath, buffer, { contentType: "image/png", upsert: false });

  if (uploadErr) {
    return { ok: false, code: "UPLOAD_FAILED", message: uploadErr.message };
  }

  // Deactivate previous active skins
  await admin.from("player_skins").update({ is_active: false }).eq("user_id", user.id);

  const nowIso = new Date().toISOString();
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
    is_active: true,
  });

  if (dbErr) {
    await admin.storage.from("skins").remove([storagePath]);
    return { ok: false, code: "DB_INSERT_FAILED", message: dbErr.message };
  }

  // Persist active skin reference directly on profiles
  const { error: profErr } = await admin
    .from("profiles")
    .update({ active_skin_id: skinId })
    .eq("id", user.id);

  if (profErr) {
    return { ok: false, code: "PROFILE_UPDATE_FAILED", message: profErr.message };
  }

  const { data: pub } = admin.storage.from("skins").getPublicUrl(storagePath);

  return {
    ok: true,
    data: {
      id: skinId,
      url: pub.publicUrl,
      model,
      name,
      date: nowIso.slice(0, 10),
    },
  };
}

export async function equipSkinAction(
  skinId: string | null
): Promise<ActionResult<{ url: string; model: "classic" | "slim" }>> {
  if (!isSupabaseConfigured()) return { ok: false, code: "BACKEND_NOT_CONFIGURED" };
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, code: "BACKEND_NOT_CONFIGURED" };

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, code: "UNAUTHORIZED" };

  const admin = createSupabaseAdminClient();

  if (skinId === null) {
    await admin.from("player_skins").update({ is_active: false }).eq("user_id", user.id);
    const { error } = await admin.from("profiles").update({ active_skin_id: null }).eq("id", user.id);
    if (error) return { ok: false, code: "RESET_FAILED", message: error.message };
    return { ok: true, data: { url: "/images/default-skin.png", model: "classic" } };
  }

  const { data: target } = await admin
    .from("player_skins")
    .select("id, storage_path, model")
    .eq("id", skinId)
    .eq("user_id", user.id)
    .single();

  if (!target) return { ok: false, code: "SKIN_NOT_FOUND", message: "Skin not found." };

  await admin.from("player_skins").update({ is_active: false }).eq("user_id", user.id);
  await admin.from("player_skins").update({ is_active: true }).eq("id", skinId).eq("user_id", user.id);
  const { error } = await admin.from("profiles").update({ active_skin_id: skinId }).eq("id", user.id);

  if (error) return { ok: false, code: "EQUIP_FAILED", message: error.message };

  const { data: pub } = admin.storage.from("skins").getPublicUrl(target.storage_path);
  return {
    ok: true,
    data: {
      url: pub.publicUrl,
      model: target.model === "slim" ? "slim" : "classic",
    },
  };
}

export async function deleteSkinAction(skinId: string): Promise<ActionResult<{ resetToDefault: boolean }>> {
  if (!isSupabaseConfigured()) return { ok: false, code: "BACKEND_NOT_CONFIGURED" };
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, code: "BACKEND_NOT_CONFIGURED" };

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, code: "UNAUTHORIZED" };

  const admin = createSupabaseAdminClient();
  const { data: skin } = await admin
    .from("player_skins")
    .select("id, storage_path, is_active")
    .eq("id", skinId)
    .eq("user_id", user.id)
    .single();

  if (!skin) return { ok: false, code: "SKIN_NOT_FOUND", message: "Skin not found." };

  await admin.storage.from("skins").remove([skin.storage_path]);
  const { error } = await admin.from("player_skins").delete().eq("id", skinId).eq("user_id", user.id);
  if (error) return { ok: false, code: "DELETE_FAILED", message: error.message };

  let resetToDefault = false;
  if (skin.is_active) {
    await admin.from("profiles").update({ active_skin_id: null }).eq("id", user.id);
    resetToDefault = true;
  }

  return { ok: true, data: { resetToDefault } };
}

export async function uploadCustomCapeAction(
  formData: FormData
): Promise<ActionResult<{ id: string; url: string; name: string; date: string }>> {
  const file = formData.get("file");
  const name = String(formData.get("name") || "Custom Cape").trim().slice(0, 40) || "Custom Cape";
  if (!(file instanceof File)) return { ok: false, code: "FILE_REQUIRED", message: "Please select a PNG file." };

  const buffer = Buffer.from(await file.arrayBuffer());
  const inspection = validateMinecraftPng(buffer, "cape");
  if (!inspection.valid) {
    return {
      ok: false,
      code: inspection.error || "INVALID_CAPE_PNG",
      message: "Cape must be a valid 64×32 PNG image (max 1 MB).",
    };
  }

  if (!isSupabaseConfigured()) return { ok: false, code: "BACKEND_NOT_CONFIGURED" };
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, code: "BACKEND_NOT_CONFIGURED" };

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, code: "UNAUTHORIZED", message: "Please sign in first." };

  const admin = createSupabaseAdminClient();
  const { data: profile } = await admin
    .from("profiles")
    .select("player_uuid")
    .eq("id", user.id)
    .single();
  if (!profile) return { ok: false, code: "PROFILE_NOT_FOUND" };

  const capeRowId = crypto.randomUUID();
  const storagePath = `${profile.player_uuid}/${capeRowId}.png`;

  const { error: uploadErr } = await admin.storage
    .from("custom-capes")
    .upload(storagePath, buffer, { contentType: "image/png", upsert: false });

  if (uploadErr) {
    return { ok: false, code: "UPLOAD_FAILED", message: uploadErr.message };
  }

  // All authenticated players can upload & equip custom capes
  await admin.from("player_capes").update({ is_equipped: false }).eq("user_id", user.id);

  const nowIso = new Date().toISOString();
  const { error: dbErr } = await admin.from("player_capes").insert({
    id: capeRowId,
    user_id: user.id,
    player_uuid: profile.player_uuid,
    is_custom: true,
    custom_storage_path: storagePath,
    custom_name: name,
    is_equipped: true,
  });

  if (dbErr) {
    await admin.storage.from("custom-capes").remove([storagePath]);
    return { ok: false, code: "DB_INSERT_FAILED", message: dbErr.message };
  }

  // Clear catalog cape pointer so custom cape is the active equipped cape
  await admin.from("profiles").update({ active_cape_id: null }).eq("id", user.id);

  const { data: pub } = admin.storage.from("custom-capes").getPublicUrl(storagePath);
  return {
    ok: true,
    data: {
      id: capeRowId,
      url: pub.publicUrl,
      name,
      date: nowIso.slice(0, 10),
    },
  };
}

export async function equipCustomCapeAction(
  capeRowId: string | null
): Promise<ActionResult<{ url: string | null }>> {
  if (!isSupabaseConfigured()) return { ok: false, code: "BACKEND_NOT_CONFIGURED" };
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, code: "BACKEND_NOT_CONFIGURED" };

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, code: "UNAUTHORIZED" };

  const admin = createSupabaseAdminClient();
  await admin.from("player_capes").update({ is_equipped: false }).eq("user_id", user.id);

  if (capeRowId === null) {
    await admin.from("profiles").update({ active_cape_id: null }).eq("id", user.id);
    return { ok: true, data: { url: null } };
  }

  const { data: cape } = await admin
    .from("player_capes")
    .select("id, custom_storage_path, is_custom, cape_id")
    .eq("id", capeRowId)
    .eq("user_id", user.id)
    .single();

  if (!cape) return { ok: false, code: "CAPE_NOT_FOUND", message: "Cape not found." };

  await admin.from("player_capes").update({ is_equipped: true }).eq("id", capeRowId).eq("user_id", user.id);
  await admin.from("profiles").update({ active_cape_id: cape.is_custom ? null : cape.cape_id }).eq("id", user.id);

  const url = cape.custom_storage_path
    ? admin.storage.from("custom-capes").getPublicUrl(cape.custom_storage_path).data.publicUrl
    : null;

  return { ok: true, data: { url } };
}

export async function deleteCustomCapeAction(capeRowId: string): Promise<ActionResult<{ unequipped: boolean }>> {
  if (!isSupabaseConfigured()) return { ok: false, code: "BACKEND_NOT_CONFIGURED" };
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, code: "BACKEND_NOT_CONFIGURED" };

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, code: "UNAUTHORIZED" };

  const admin = createSupabaseAdminClient();
  const { data: cape } = await admin
    .from("player_capes")
    .select("id, custom_storage_path, is_equipped")
    .eq("id", capeRowId)
    .eq("user_id", user.id)
    .single();

  if (!cape) return { ok: false, code: "CAPE_NOT_FOUND", message: "Cape not found." };

  if (cape.custom_storage_path) {
    await admin.storage.from("custom-capes").remove([cape.custom_storage_path]);
  }
  const { error } = await admin.from("player_capes").delete().eq("id", capeRowId).eq("user_id", user.id);
  if (error) return { ok: false, code: "DELETE_FAILED", message: error.message };

  return { ok: true, data: { unequipped: Boolean(cape.is_equipped) } };
}
