import { NextResponse } from "next/server";
import { isSupabaseConfigured } from "@/lib/env";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";
export const revalidate = 0;

/**
 * Public store catalog endpoint.
 * Always returns live data from Supabase with Cache-Control: no-store.
 */
export async function GET(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { ok: false, error: { code: "BACKEND_NOT_CONFIGURED", message: "Supabase not configured" } },
      { status: 503, headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  }

  try {
    const { searchParams } = new URL(request.url);
    const category = searchParams.get("category")?.trim();
    const nowIso = new Date().toISOString();

    const admin = createSupabaseAdminClient();
    let query = admin.from("products").select("*").eq("is_active", true);

    if (category && category !== "all") {
      query = query.eq("category", category);
    }

    const { data: rawProducts, error } = await query;
    if (error) {
      return NextResponse.json(
        { ok: false, error: { code: "DB_ERROR", message: error.message } },
        { status: 500, headers: { "Cache-Control": "no-store, max-age=0" } }
      );
    }

    const now = Date.now();
    const products = (rawProducts || [])
      .filter((p) => {
        if (p.available_from && new Date(p.available_from).getTime() > now) return false;
        if (p.available_until && new Date(p.available_until).getTime() < now) return false;
        if (typeof p.stock_quantity === "number" && p.stock_quantity <= 0) return false;
        return true;
      })
      .sort((a, b) => {
        const fa = a.is_featured ? 1 : 0;
        const fb = b.is_featured ? 1 : 0;
        if (fa !== fb) return fb - fa;
        const pa = Number(a.display_priority ?? 0);
        const pb = Number(b.display_priority ?? 0);
        if (pa !== pb) return pb - pa;
        return Number(a.price_hc ?? 0) - Number(b.price_hc ?? 0);
      });

    const ids = products.map((p) => p.id);
    const variantsByProduct = new Map<string, unknown[]>();

    if (ids.length > 0) {
      const { data: variants } = await admin
        .from("product_variants")
        .select("*")
        .in("product_id", ids)
        .eq("is_active", true)
        .order("sort_order", { ascending: true });

      for (const v of variants || []) {
        const list = variantsByProduct.get(v.product_id) || [];
        list.push({
          id: v.id,
          productId: v.product_id,
          labelKa: v.label_ka || v.label_en,
          labelEn: v.label_en || v.label_ka,
          durationType: v.duration_type,
          durationDays: v.duration_days,
          priceHC: Number(v.price_hc),
          discountPriceHC: v.discount_price_hc !== null ? Number(v.discount_price_hc) : null,
          priceGEL: Number(v.price_gel),
          sortOrder: v.sort_order,
        });
        variantsByProduct.set(v.product_id, list);
      }
    }

    const mapped = products.map((p) => ({
      id: p.id,
      category: p.category,
      rankId: p.grants_rank_id ?? p.rank_id ?? null,
      nameEn: p.name_en || p.name || p.id,
      nameKa: p.name_ka || p.name || p.id,
      descEn: p.description_en || p.description || "",
      descKa: p.description_ka || p.description || "",
      imageUrl: p.image_url ?? null,
      customIconUrl: p.custom_icon_url ?? null,
      defaultIconKey: p.default_icon_key ?? null,
      badges: Array.isArray(p.badges) ? p.badges : p.badge ? [p.badge] : [],
      isFeatured: Boolean(p.is_featured),
      displayPriority: Number(p.display_priority ?? 0),
      includedItems: Array.isArray(p.included_items) ? p.included_items : [],
      privileges: Array.isArray(p.privileges) ? p.privileges : [],
      commands: Array.isArray(p.commands) ? p.commands : [],
      restrictionsEn: p.restrictions_en ?? null,
      restrictionsKa: p.restrictions_ka ?? null,
      priceHC: Number(p.price_hc ?? 0),
      discountPriceHC: p.discount_price_hc !== null && p.discount_price_hc !== undefined ? Number(p.discount_price_hc) : null,
      priceGEL: Number(p.price_gel ?? 0),
      purchaseType: p.purchase_type || "repeatable",
      targetServerId: p.target_server_id ?? null,
      stockQuantity: p.stock_quantity ?? null,
      maxPerPlayer: p.max_per_player ?? null,
      durationDays: p.duration_days ?? null,
      requiredRankId: p.required_rank_id ?? null,
      isActive: true,
      variants: variantsByProduct.get(p.id) || [],
    }));

    return NextResponse.json(
      { ok: true, data: mapped, meta: { fetchedAt: nowIso, count: mapped.length } },
      { status: 200, headers: { "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0" } }
    );
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "INTERNAL_ERROR",
          message: err instanceof Error ? err.message : "Failed to load products",
        },
      },
      { status: 500, headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  }
}
