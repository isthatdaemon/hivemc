"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { requireStaffPermission } from "@/lib/auth/rbac";
import type { ActionResult } from "./notifications";

// ===========================================================================
// 1. SERVER MANAGEMENT (Admin+)
//    Sensitive connection details (IP, port, query credentials, plugin token)
//    are stored EXCLUSIVELY in RLS-protected public.server_private_configs.
// ===========================================================================
export interface AdminServerItem {
  id: string;
  name: string;
  modpack: string;
  modpackVersion: string;
  version: string;
  modloader: string;
  loaderVersion: string;
  status: "online" | "offline" | "maintenance";
  playersOnline: number;
  playersMax: number;
  tps: number;
  latencyMs: number | null;
  motd: string | null;
  minRamGb: number;
  recRamGb: number;
  // Private fields (returned ONLY to authenticated Admin+ via Server Action)
  serverHost: string;
  serverPort: number;
  queryEnabled: boolean;
  queryPort: number;
  queryMode: "slp" | "query" | "plugin_api";
  pluginApiUrl: string;
  pluginApiToken: string;
  proxyConnectAddress: string;
  autoConnect: boolean;
  manifestUrl: string;
  manifestVersion: string;
  manifestUpdatedAt: string | null;
  manifestFileCount: number;
  manifestTotalBytes: number;
  coverImageUrl: string;
  descriptionKa: string;
  descriptionEn: string;
  isVisible: boolean;
  isEnabled: boolean;
  displayOrder: number;
}

export async function listAdminServersCmsAction(): Promise<ActionResult<AdminServerItem[]>> {
  const guard = await requireStaffPermission("servers.manage");
  if (!guard.ok) return { ok: false, code: guard.code, message: guard.message };

  const admin = createSupabaseAdminClient();
  const [{ data, error }, { data: privRows }] = await Promise.all([
    admin.from("servers").select("*").order("id", { ascending: true }),
    admin.from("server_private_configs").select("*"),
  ]);
  if (error) return { ok: false, code: "DB_ERROR", message: error.message };

  const privMap = new Map((privRows || []).map((r) => [r.server_id as string, r]));

  const items: AdminServerItem[] = (data || []).map((s) => {
    const priv = privMap.get(s.id);
    return {
      id: s.id,
      name: s.name,
      modpack: s.modpack,
      modpackVersion: s.modpack_version || s.manifest_version || "1.0.0",
      version: s.version,
      modloader: s.modloader || "NeoForge",
      loaderVersion: s.loader_version || "",
      status: s.status || "online",
      playersOnline: Number(s.players_online ?? 0),
      playersMax: Number(s.players_max ?? 150),
      tps: Number(s.tps ?? 20),
      latencyMs: typeof s.latency_ms === "number" ? s.latency_ms : null,
      motd: s.motd || null,
      minRamGb: Number(s.min_ram_gb ?? 4),
      recRamGb: Number(s.rec_ram_gb ?? 6),
      serverHost: priv?.server_host || s.server_host || "",
      serverPort: Number(priv?.server_port ?? s.server_port ?? 25565),
      queryEnabled: priv ? priv.query_enabled !== false : true,
      queryPort: Number(priv?.query_port ?? priv?.server_port ?? s.server_port ?? 25565),
      queryMode: (priv?.query_mode || "slp") as "slp" | "query" | "plugin_api",
      pluginApiUrl: priv?.plugin_api_url || "",
      pluginApiToken: priv?.plugin_api_token || "",
      proxyConnectAddress: priv?.proxy_connect_address || "",
      autoConnect: s.auto_connect !== false,
      manifestUrl: s.manifest_url || "",
      manifestVersion: s.manifest_version || s.modpack_version || "1.0.0",
      manifestUpdatedAt: s.manifest_updated_at || null,
      manifestFileCount: Number(s.manifest_file_count ?? 0),
      manifestTotalBytes: Number(s.manifest_total_bytes ?? 0),
      coverImageUrl: s.cover_image_url || "",
      descriptionKa: s.description_ka || "",
      descriptionEn: s.description_en || "",
      isVisible: s.is_visible !== false,
      isEnabled: s.is_enabled !== false,
      displayOrder: Number(s.display_order ?? 0),
    };
  });
  items.sort((a, b) => a.displayOrder - b.displayOrder);
  return { ok: true, data: items };
}

export async function upsertServerCmsAction(input: {
  id: string;
  name: string;
  modpack: string;
  modpackVersion?: string;
  version: string;
  modloader?: string;
  loaderVersion?: string;
  status: "online" | "offline" | "maintenance";
  playersMax: number;
  minRamGb?: number;
  recRamGb?: number;
  serverHost?: string;
  serverPort?: number;
  queryEnabled?: boolean;
  queryPort?: number;
  queryMode?: "slp" | "query" | "plugin_api";
  pluginApiUrl?: string;
  pluginApiToken?: string;
  proxyConnectAddress?: string;
  autoConnect?: boolean;
  manifestUrl?: string;
  manifestVersion?: string;
  coverImageUrl?: string | null;
  descriptionKa?: string;
  descriptionEn?: string;
  isVisible?: boolean;
  isEnabled?: boolean;
  displayOrder?: number;
}): Promise<ActionResult> {
  const guard = await requireStaffPermission("servers.manage");
  if (!guard.ok) return { ok: false, code: guard.code, message: guard.message };

  const cleanId = input.id.trim().toLowerCase().replace(/[^a-z0-9_-]/g, "-");
  if (!cleanId || !input.name.trim()) {
    return { ok: false, code: "VALIDATION_ERROR", message: "Server ID and name are required." };
  }

  const minRam = Math.max(2, Math.min(32, Math.round(input.minRamGb || 4)));
  const recRam = Math.max(minRam, Math.min(32, Math.round(input.recRamGb || 6)));
  const versionStr = input.manifestVersion?.trim() || input.modpackVersion?.trim() || "1.0.0";
  const safePort = Math.max(1, Math.min(65535, Math.round(input.serverPort || 25565)));
  const safeQueryPort = Math.max(1, Math.min(65535, Math.round(input.queryPort || safePort)));

  const admin = createSupabaseAdminClient();
  // Keep raw backend IP/port NULL on public.servers so public queries never leak them
  const { error } = await admin.from("servers").upsert({
    id: cleanId,
    name: input.name.trim(),
    modpack: input.modpack.trim(),
    modpack_version: versionStr,
    version: input.version.trim(),
    modloader: input.modloader?.trim() || "NeoForge",
    loader_version: input.loaderVersion?.trim() || null,
    status: input.status,
    players_max: Math.max(1, Math.round(input.playersMax || 150)),
    min_ram_gb: minRam,
    rec_ram_gb: recRam,
    server_host: null,
    server_port: 25565,
    auto_connect: input.autoConnect !== false,
    manifest_url: input.manifestUrl?.trim() || null,
    manifest_version: versionStr,
    manifest_updated_at: new Date().toISOString(),
    cover_image_url: input.coverImageUrl?.trim() || null,
    description_ka: input.descriptionKa?.trim() || "",
    description_en: input.descriptionEn?.trim() || "",
    is_visible: input.isVisible !== false,
    is_enabled: input.isEnabled !== false,
    display_order: Math.round(input.displayOrder || 0),
    updated_at: new Date().toISOString(),
  });

  if (error) return { ok: false, code: "DB_ERROR", message: error.message };

  // Store sensitive connection & query credentials strictly in RLS-locked server_private_configs
  const { error: privErr } = await admin.from("server_private_configs").upsert({
    server_id: cleanId,
    server_host: input.serverHost?.trim() || null,
    server_port: safePort,
    query_enabled: input.queryEnabled !== false,
    query_port: safeQueryPort,
    query_mode: input.queryMode || "slp",
    plugin_api_url: input.pluginApiUrl?.trim() || null,
    plugin_api_token: input.pluginApiToken?.trim() || null,
    proxy_connect_address: input.proxyConnectAddress?.trim() || null,
    updated_at: new Date().toISOString(),
  });

  if (privErr) return { ok: false, code: "DB_ERROR", message: privErr.message };

  await admin.from("audit_logs").insert({
    user_id: guard.userId,
    actor: guard.username,
    action: "server.saved",
    target_type: "server",
    target_id: cleanId,
    details: {
      name: input.name,
      status: input.status,
      queryMode: input.queryMode || "slp",
      isVisible: input.isVisible !== false,
      isEnabled: input.isEnabled !== false,
      modpackVersion: versionStr,
    },
  });

  revalidatePath("/servers");
  revalidatePath("/");
  revalidatePath("/api/v1/servers");
  revalidatePath("/api/v1/servers/status");
  revalidatePath("/api/v1/launcher/config");
  revalidatePath(`/api/v1/launcher/manifest/${cleanId}`);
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
  revalidatePath("/api/v1/servers/status");
  revalidatePath("/api/v1/launcher/config");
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
  excerptKa: string;
  excerptEn: string;
  contentKa: string;
  contentEn: string;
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
      excerptKa: n.excerpt_ka || "",
      excerptEn: n.excerpt_en || "",
      contentKa: n.content_ka || "",
      contentEn: n.content_en || "",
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
  excerptKa?: string;
  excerptEn?: string;
  contentKa?: string;
  contentEn?: string;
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
    excerpt_ka: input.excerptKa?.trim() || "",
    excerpt_en: input.excerptEn?.trim() || input.excerptKa?.trim() || "",
    content_ka: input.contentKa?.trim() || "",
    content_en: input.contentEn?.trim() || input.contentKa?.trim() || "",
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
