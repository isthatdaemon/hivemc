"use server";

import { revalidatePath } from "next/cache";
import { isSupabaseConfigured } from "@/lib/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { hasPermission, normalizeRole } from "@/lib/auth/roles";

const MAX_ICON_BYTES = 2 * 1024 * 1024;
const ALLOWED_MIME = new Set(["image/png", "image/webp"]);

async function requireStoreAdmin() {
  if (!isSupabaseConfigured()) return { error: "Supabase is not configured." };
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { error: "Supabase is not configured." };
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error || !user) return { error: "Authentication required." };

  const admin = createSupabaseAdminClient();
  const { data: profile } = await admin
    .from("profiles")
    .select("id, username, role")
    .eq("id", user.id)
    .single();
  if (!profile) return { error: "Profile not found." };

  const role = normalizeRole(profile.role);
  if (!hasPermission(role, "store.manage")) {
    return { error: "Only Admins and Founders can manage the store." };
  }
  return { admin, profile, role };
}

export async function uploadStoreIconAction(
  productId: string,
  formData: FormData
): Promise<{ ok: boolean; url?: string; error?: string }> {
  const ctx = await requireStoreAdmin();
  if ("error" in ctx) return { ok: false, error: ctx.error };

  const file = formData.get("file") as File | null;
  if (!file) return { ok: false, error: "No image file provided." };
  if (!ALLOWED_MIME.has(file.type)) {
    return { ok: false, error: "Only transparent PNG or WebP images are supported." };
  }
  if (file.size > MAX_ICON_BYTES) {
    return { ok: false, error: "Icon file size must be 2 MB or smaller." };
  }

  const ext = file.type === "image/webp" ? "webp" : "png";
  const safeId = productId.replace(/[^a-zA-Z0-9_-]/g, "_");
  const path = `${safeId}-${Date.now()}.${ext}`;
  const buffer = Buffer.from(await file.arrayBuffer());

  const { error: uploadErr } = await ctx.admin.storage
    .from("store-icons")
    .upload(path, buffer, { contentType: file.type, upsert: true });

  if (uploadErr) return { ok: false, error: uploadErr.message };

  const { data: pub } = ctx.admin.storage.from("store-icons").getPublicUrl(path);
  const publicUrl = pub.publicUrl;

  const { error: updateErr } = await ctx.admin
    .from("products")
    .update({ custom_icon_url: publicUrl })
    .eq("id", productId);

  if (updateErr) return { ok: false, error: updateErr.message };

  try {
    await ctx.admin.from("audit_logs").insert({
      actor_id: ctx.profile.id,
      actor_username: ctx.profile.username,
      actor_role: ctx.role,
      action: "store.icon_uploaded",
      target_type: "product",
      target_id: productId,
      details: { path, publicUrl },
    });
  } catch {
    // non-fatal
  }

  revalidatePath("/store");
  revalidatePath("/admin");
  return { ok: true, url: publicUrl };
}

export async function removeStoreIconAction(
  productId: string
): Promise<{ ok: boolean; error?: string }> {
  const ctx = await requireStoreAdmin();
  if ("error" in ctx) return { ok: false, error: ctx.error };

  const { error } = await ctx.admin
    .from("products")
    .update({ custom_icon_url: null })
    .eq("id", productId);
  if (error) return { ok: false, error: error.message };

  revalidatePath("/store");
  revalidatePath("/admin");
  return { ok: true };
}

export async function updateProductPresentationAction(input: {
  productId: string;
  defaultIconKey?: string | null;
  badges?: string[];
  isFeatured?: boolean;
  displayPriority?: number;
  restrictionsEn?: string | null;
  restrictionsKa?: string | null;
}): Promise<{ ok: boolean; error?: string }> {
  const ctx = await requireStoreAdmin();
  if ("error" in ctx) return { ok: false, error: ctx.error };

  const validBadges = new Set([
    "most_popular",
    "top_tier",
    "best_value",
    "recommended",
    "new",
    "limited_edition",
    "special_offer",
  ]);
  const cleanBadges = (input.badges || []).filter((b) => validBadges.has(b));

  const { error } = await ctx.admin
    .from("products")
    .update({
      default_icon_key: input.defaultIconKey || null,
      badges: cleanBadges,
      is_featured: Boolean(input.isFeatured),
      display_priority: Number.isFinite(input.displayPriority) ? Math.floor(input.displayPriority!) : 0,
      restrictions_en: input.restrictionsEn || null,
      restrictions_ka: input.restrictionsKa || null,
    })
    .eq("id", input.productId);

  if (error) return { ok: false, error: error.message };

  try {
    await ctx.admin.from("audit_logs").insert({
      actor_id: ctx.profile.id,
      actor_username: ctx.profile.username,
      actor_role: ctx.role,
      action: "store.badges_updated",
      target_type: "product",
      target_id: input.productId,
      details: { badges: cleanBadges, isFeatured: input.isFeatured, displayPriority: input.displayPriority },
    });
  } catch {
    // non-fatal
  }

  revalidatePath("/store");
  revalidatePath("/admin");
  return { ok: true };
}

export type AnalyticsRange =
  | "today"
  | "7d"
  | "30d"
  | "current_month"
  | "previous_month"
  | "current_year"
  | "all"
  | "custom";

export interface RankedProductStat {
  key: string;
  name: string;
  category: string;
  count: number;
  revenueHc: number;
  revenueGel: number;
}

export interface StoreAnalyticsResult {
  ok: boolean;
  error?: string;
  data?: {
    overview: {
      totalPurchases: number;
      totalHcSpent: number;
      revenueGel: number;
      uniqueCustomers: number;
      avgPurchaseHc: number;
      successfulTx: number;
      failedTx: number;
      refundedTx: number;
      activeTempRanks: number;
      lifetimeRanks: number;
    };
    topProducts: RankedProductStat[];
    topRanks: RankedProductStat[];
    topKeys: RankedProductStat[];
    topCosmetics: RankedProductStat[];
    highestRevenue: RankedProductStat[];
    categories: Array<{ category: string; count: number; revenueHc: number }>;
    monthlyVsLifetime: { monthly: number; lifetime: number };
    byServer: Array<{ serverId: string; count: number; revenueHc: number }>;
  };
}

function getDateBounds(range: AnalyticsRange, customFrom?: string, customTo?: string): { from?: string; to?: string } {
  const now = new Date();
  const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).toISOString();

  switch (range) {
    case "today":
      return { from: startOfDay(now) };
    case "7d":
      return { from: new Date(now.getTime() - 7 * 86_400_000).toISOString() };
    case "30d":
      return { from: new Date(now.getTime() - 30 * 86_400_000).toISOString() };
    case "current_month":
      return { from: new Date(now.getFullYear(), now.getMonth(), 1).toISOString() };
    case "previous_month": {
      const from = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const to = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999);
      return { from: from.toISOString(), to: to.toISOString() };
    }
    case "current_year":
      return { from: new Date(now.getFullYear(), 0, 1).toISOString() };
    case "custom":
      return {
        from: customFrom ? new Date(`${customFrom}T00:00:00Z`).toISOString() : undefined,
        to: customTo ? new Date(`${customTo}T23:59:59Z`).toISOString() : undefined,
      };
    case "all":
    default:
      return {};
  }
}

export async function getStoreAnalyticsAction(
  range: AnalyticsRange = "30d",
  customFrom?: string,
  customTo?: string
): Promise<StoreAnalyticsResult> {
  const ctx = await requireStoreAdmin();
  if ("error" in ctx) return { ok: false, error: ctx.error };

  try {
    const { from, to } = getDateBounds(range, customFrom, customTo);
    let q = ctx.admin
      .from("purchases")
      .select("id, user_id, product_id, item_name, category, amount_hc, amount_gel, status, source, duration_type, target_server_id, created_at");

    if (from) q = q.gte("created_at", from);
    if (to) q = q.lte("created_at", to);

    const [purchasesRes, activeRanksRes] = await Promise.all([
      q.order("created_at", { ascending: false }).limit(5000),
      ctx.admin.from("player_ranks").select("expires_at, is_active").eq("is_active", true),
    ]);

    if (purchasesRes.error) {
      return { ok: false, error: purchasesRes.error.message };
    }

    const allRows = (purchasesRes.data || []) as Array<{
      id: string;
      user_id: string | null;
      product_id: string | null;
      item_name: string | null;
      category: string | null;
      amount_hc: number | null;
      amount_gel: number | null;
      status: string | null;
      source?: string | null;
      duration_type?: string | null;
      target_server_id?: string | null;
      created_at: string;
    }>;

    // Exclude admin gifts / manual grants from paid sales statistics
    const paidRows = allRows.filter((r) => {
      const src = (r.source || "store").toLowerCase();
      return src !== "manual" && src !== "gift" && src !== "admin_grant";
    });

    const successful = paidRows.filter((r) => r.status === "completed");
    const failedTx = paidRows.filter((r) => r.status === "failed" || r.status === "cancelled").length;
    const refundedTx = paidRows.filter((r) => r.status === "refunded").length;

    const totalHcSpent = successful.reduce((s, r) => s + Number(r.amount_hc || 0), 0);
    const revenueGel = successful.reduce(
      (s, r) => s + (r.amount_gel != null ? Number(r.amount_gel) : Number(r.amount_hc || 0) / 100),
      0
    );
    const uniqueCustomers = new Set(successful.map((r) => r.user_id).filter(Boolean)).size;
    const avgPurchaseHc = successful.length > 0 ? Math.round(totalHcSpent / successful.length) : 0;

    const nowMs = Date.now();
    const activeRanks = activeRanksRes.data || [];
    const activeTempRanks = activeRanks.filter(
      (r) => r.expires_at && new Date(r.expires_at).getTime() > nowMs
    ).length;
    const lifetimeRanks = activeRanks.filter((r) => !r.expires_at).length;

    const prodMap = new Map<string, RankedProductStat>();
    const catMap = new Map<string, { category: string; count: number; revenueHc: number }>();
    const serverMap = new Map<string, { serverId: string; count: number; revenueHc: number }>();
    let monthlyRankPurchases = 0;
    let lifetimeRankPurchases = 0;

    for (const r of successful) {
      const key = r.product_id || r.item_name || "unknown";
      const name = r.item_name || r.product_id || "Unknown Product";
      const category = r.category || "other";
      const hc = Number(r.amount_hc || 0);
      const gel = r.amount_gel != null ? Number(r.amount_gel) : hc / 100;

      const cur = prodMap.get(key) || { key, name, category, count: 0, revenueHc: 0, revenueGel: 0 };
      cur.count += 1;
      cur.revenueHc += hc;
      cur.revenueGel += gel;
      prodMap.set(key, cur);

      const catCur = catMap.get(category) || { category, count: 0, revenueHc: 0 };
      catCur.count += 1;
      catCur.revenueHc += hc;
      catMap.set(category, catCur);

      const srv = r.target_server_id || "network";
      const srvCur = serverMap.get(srv) || { serverId: srv, count: 0, revenueHc: 0 };
      srvCur.count += 1;
      srvCur.revenueHc += hc;
      serverMap.set(srv, srvCur);

      if (category === "ranks") {
        if (r.duration_type === "monthly" || r.duration_type === "temporary") {
          monthlyRankPurchases += 1;
        } else {
          lifetimeRankPurchases += 1;
        }
      }
    }

    const byCount = Array.from(prodMap.values()).sort((a, b) => b.count - a.count);
    const highestRevenue = Array.from(prodMap.values()).sort((a, b) => b.revenueHc - a.revenueHc).slice(0, 10);

    return {
      ok: true,
      data: {
        overview: {
          totalPurchases: successful.length,
          totalHcSpent,
          revenueGel: Math.round(revenueGel * 100) / 100,
          uniqueCustomers,
          avgPurchaseHc,
          successfulTx: successful.length,
          failedTx,
          refundedTx,
          activeTempRanks,
          lifetimeRanks,
        },
        topProducts: byCount.slice(0, 10),
        topRanks: byCount.filter((p) => p.category === "ranks").slice(0, 10),
        topKeys: byCount.filter((p) => p.category === "keys").slice(0, 10),
        topCosmetics: byCount.filter((p) => p.category === "cosmetics").slice(0, 10),
        highestRevenue,
        categories: Array.from(catMap.values()).sort((a, b) => b.revenueHc - a.revenueHc),
        monthlyVsLifetime: { monthly: monthlyRankPurchases, lifetime: lifetimeRankPurchases },
        byServer: Array.from(serverMap.values()).sort((a, b) => b.count - a.count),
      },
    };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Failed to load analytics" };
  }
}
