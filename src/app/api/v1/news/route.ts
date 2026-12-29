import { NextResponse } from "next/server";
import { isSupabaseConfigured } from "@/lib/env";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";
export const revalidate = 0;

/**
 * Public published news endpoint with no-store caching.
 * Excludes drafts and future-scheduled articles.
 */
export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ ok: false, data: [] }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }

  try {
    const admin = createSupabaseAdminClient();
    const { data, error } = await admin
      .from("news_articles")
      .select("*")
      .eq("is_published", true)
      .order("published_at", { ascending: false })
      .limit(50);

    if (error) {
      return NextResponse.json({ ok: false, error: { message: error.message } }, { status: 500, headers: { "Cache-Control": "no-store" } });
    }

    const now = Date.now();
    const published = (data || [])
      .filter((n) => !n.scheduled_for || new Date(n.scheduled_for).getTime() <= now)
      .map((n) => ({
        id: n.id,
        slug: n.slug,
        category: n.category,
        titleKa: n.title_ka,
        titleEn: n.title_en || n.title_ka,
        titleRu: n.title_ru || n.title_ka,
        excerptKa: n.excerpt_ka || "",
        excerptEn: n.excerpt_en || n.excerpt_ka || "",
        excerptRu: n.excerpt_ru || n.excerpt_ka || "",
        contentKa: n.content_ka || "",
        contentEn: n.content_en || n.content_ka || "",
        contentRu: n.content_ru || n.content_ka || "",
        imageUrl: n.image_url || null,
        authorName: n.author_name || "Hive Team",
        isFeatured: Boolean(n.is_featured),
        publishedAt: n.published_at || n.created_at,
      }));

    return NextResponse.json(
      { ok: true, data: published },
      { status: 200, headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: { message: err instanceof Error ? err.message : "Failed to load news" } },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
