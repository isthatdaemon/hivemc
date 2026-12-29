"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { requireStaffPermission } from "@/lib/auth/rbac";
import type { ActionResult } from "./notifications";

// ===========================================================================
// 1. SERVER MANAGEMENT (Admin+)
// ===========================================================================
export interface AdminServerItem {
  id: string;
  name: string;
  modpack: string;
  version: string;
  modloader: string;
  status: "online" | "offline" | "maintenance";
  playersOnline: number;
  playersMax: number;
  tps: number;
  serverHost: string;
  manifestUrl: string;
  coverImageUrl: string;
  descriptionKa: string;
  descriptionEn: string;
  descriptionRu: string;
  isVisible: boolean;
  displayOrder: number;
}

export async function listAdminServersCmsAction(): Promise<ActionResult<AdminServerItem[]>> {
  const guard = await requireStaffPermission("servers.manage");
  if (!guard.ok) return { ok: false, code: guard.code, message: guard.message };

  const admin = createSupabaseAdminClient();
  const { data, error } = await admin.from("servers").select("*").order("id", { ascending: true });
  if (error) return { ok: false, code: "DB_ERROR", message: error.message };

  const items: AdminServerItem[] = (data || []).map((s) => ({
    id: s.id,
    name: s.name,
    modpack: s.modpack,
    version: s.version,
    modloader: s.modloader || "NeoForge",
    status: s.status || "online",
    playersOnline: Number(s.players_online ?? 0),
    playersMax: Number(s.players_max ?? 150),
    tps: Number(s.tps ?? 20),
    serverHost: s.server_host || "",
    manifestUrl: s.manifest_url || "",
    coverImageUrl: s.cover_image_url || "",
    descriptionKa: s.description_ka || "",
    descriptionEn: s.description_en || "",
    descriptionRu: s.description_ru || "",
    isVisible: s.is_visible !== false,
    displayOrder: Number(s.display_order ?? 0),
  }));
  items.sort((a, b) => a.displayOrder - b.displayOrder);
  return { ok: true, data: items };
}

export async function upsertServerCmsAction(input: {
  id: string;
  name: string;
  modpack: string;
  version: string;
  modloader?: string;
  status: "online" | "offline" | "maintenance";
  playersMax: number;
  serverHost?: string;
  manifestUrl?: string;
  coverImageUrl?: string | null;
  descriptionKa?: string;
  descriptionEn?: string;
  descriptionRu?: string;
  isVisible?: boolean;
  displayOrder?: number;
}): Promise<ActionResult> {
  const guard = await requireStaffPermission("servers.manage");
  if (!guard.ok) return { ok: false, code: guard.code, message: guard.message };

  const cleanId = input.id.trim().toLowerCase().replace(/[^a-z0-9_-]/g, "-");
  if (!cleanId || !input.name.trim()) {
    return { ok: false, code: "VALIDATION_ERROR", message: "Server ID and name are required." };
  }

  const admin = createSupabaseAdminClient();
  const { error } = await admin.from("servers").upsert({
    id: cleanId,
    name: input.name.trim(),
    modpack: input.modpack.trim(),
    version: input.version.trim(),
    modloader: input.modloader?.trim() || "NeoForge",
    status: input.status,
    players_max: Math.max(1, Math.round(input.playersMax || 150)),
    server_host: input.serverHost?.trim() || null,
    manifest_url: input.manifestUrl?.trim() || null,
    cover_image_url: input.coverImageUrl?.trim() || null,
    description_ka: input.descriptionKa?.trim() || "",
    description_en: input.descriptionEn?.trim() || "",
    description_ru: input.descriptionRu?.trim() || "",
    is_visible: input.isVisible !== false,
    display_order: Math.round(input.displayOrder || 0),
    updated_at: new Date().toISOString(),
  });

  if (error) return { ok: false, code: "DB_ERROR", message: error.message };

  await admin.from("audit_logs").insert({
    user_id: guard.userId,
    actor: guard.username,
    action: "server.saved",
    target_type: "server",
    target_id: cleanId,
    details: { name: input.name, status: input.status, isVisible: input.isVisible !== false },
  });

  revalidatePath("/servers");
  revalidatePath("/");
  revalidatePath("/api/v1/servers");
  return { ok: true };
}

export async function deleteServerCmsAction(serverId: string): Promise<ActionResult> {
  const guard = await requireStaffPermission("servers.manage");
  if (!guard.ok) return { ok: false, code: guard.code, message: guard.message };

  const admin = createSupabaseAdminClient();
  const { error } = await admin.from("servers").delete().eq("id", serverId);
  if (error) return { ok: false, code: "DB_ERROR", message: error.message };

  await admin.from("audit_logs").insert({
    user_id: guard.userId,
    actor: guard.username,
    action: "server.deleted",
    target_type: "server",
    target_id: serverId,
  });

  revalidatePath("/servers");
  revalidatePath("/");
  revalidatePath("/api/v1/servers");
  return { ok: true };
}

// ===========================================================================
// 2. NEWS & ANNOUNCEMENTS CMS (Admin+)
// ===========================================================================
export interface AdminNewsItem {
  id: string;
  slug: string;
  category: "updates" | "announcements" | "events" | "maintenance";
  titleKa: string;
  titleEn: string;
  titleRu: string;
  excerptKa: string;
  excerptEn: string;
  excerptRu: string;
  contentKa: string;
  contentEn: string;
  contentRu: string;
  imageUrl: string | null;
  authorName: string;
  isPublished: boolean;
  isFeatured: boolean;
  scheduledFor: string | null;
  publishedAt: string;
}

export async function listAdminNewsCmsAction(): Promise<ActionResult<AdminNewsItem[]>> {
  const guard = await requireStaffPermission("news.manage");
  if (!guard.ok) return { ok: false, code: guard.code, message: guard.message };

  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from("news_articles")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(100);

  if (error) return { ok: false, code: "DB_ERROR", message: error.message };

  return {
    ok: true,
    data: (data || []).map((n) => ({
      id: n.id,
      slug: n.slug,
      category: n.category,
      titleKa: n.title_ka,
      titleEn: n.title_en || "",
      titleRu: n.title_ru || "",
      excerptKa: n.excerpt_ka || "",
      excerptEn: n.excerpt_en || "",
      excerptRu: n.excerpt_ru || "",
      contentKa: n.content_ka || "",
      contentEn: n.content_en || "",
      contentRu: n.content_ru || "",
      imageUrl: n.image_url || null,
      authorName: n.author_name || "Hive Team",
      isPublished: Boolean(n.is_published),
      isFeatured: Boolean(n.is_featured),
      scheduledFor: n.scheduled_for || null,
      publishedAt: n.published_at || n.created_at,
    })),
  };
}

export async function upsertNewsCmsAction(input: {
  id?: string;
  slug: string;
  category: "updates" | "announcements" | "events" | "maintenance";
  titleKa: string;
  titleEn?: string;
  titleRu?: string;
  excerptKa?: string;
  excerptEn?: string;
  excerptRu?: string;
  contentKa?: string;
  contentEn?: string;
  contentRu?: string;
  imageUrl?: string | null;
  isPublished: boolean;
  isFeatured?: boolean;
  scheduledFor?: string | null;
}): Promise<ActionResult> {
  const guard = await requireStaffPermission("news.manage");
  if (!guard.ok) return { ok: false, code: guard.code, message: guard.message };

  const cleanSlug = input.slug.trim().toLowerCase().replace(/[^a-z0-9_-]/g, "-");
  if (!cleanSlug || !input.titleKa.trim()) {
    return { ok: false, code: "VALIDATION_ERROR", message: "Slug and Georgian title are required." };
  }

  const admin = createSupabaseAdminClient();
  const payload = {
    slug: cleanSlug,
    category: input.category,
    title_ka: input.titleKa.trim(),
    title_en: input.titleEn?.trim() || input.titleKa.trim(),
    title_ru: input.titleRu?.trim() || input.titleKa.trim(),
    excerpt_ka: input.excerptKa?.trim() || "",
    excerpt_en: input.excerptEn?.trim() || input.excerptKa?.trim() || "",
    excerpt_ru: input.excerptRu?.trim() || input.excerptKa?.trim() || "",
    content_ka: input.contentKa?.trim() || "",
    content_en: input.contentEn?.trim() || input.contentKa?.trim() || "",
    content_ru: input.contentRu?.trim() || input.contentKa?.trim() || "",
    image_url: input.imageUrl?.trim() || null,
    author_id: guard.userId,
    author_name: guard.username,
    is_published: Boolean(input.isPublished),
    is_featured: Boolean(input.isFeatured),
    scheduled_for: input.scheduledFor || null,
    published_at: input.scheduledFor || new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  const { error } = input.id
    ? await admin.from("news_articles").update(payload).eq("id", input.id)
    : await admin.from("news_articles").insert(payload);

  if (error) return { ok: false, code: "DB_ERROR", message: error.message };

  await admin.from("audit_logs").insert({
    user_id: guard.userId,
    actor: guard.username,
    action: input.id ? "news.updated" : "news.created",
    target_type: "news",
    target_id: cleanSlug,
    details: { isPublished: input.isPublished, isFeatured: Boolean(input.isFeatured) },
  });

  revalidatePath("/news");
  revalidatePath("/");
  revalidatePath("/api/v1/news");
  return { ok: true };
}

export async function deleteNewsCmsAction(id: string): Promise<ActionResult> {
  const guard = await requireStaffPermission("news.manage");
  if (!guard.ok) return { ok: false, code: guard.code, message: guard.message };

  const admin = createSupabaseAdminClient();
  const { error } = await admin.from("news_articles").delete().eq("id", id);
  if (error) return { ok: false, code: "DB_ERROR", message: error.message };

  await admin.from("audit_logs").insert({
    user_id: guard.userId,
    actor: guard.username,
    action: "news.deleted",
    target_type: "news",
    target_id: id,
  });

  revalidatePath("/news");
  revalidatePath("/");
  revalidatePath("/api/v1/news");
  return { ok: true };
}
