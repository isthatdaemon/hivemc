"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Calendar, Loader2, AlertTriangle } from "lucide-react";
import { useApp } from "@/context/AppContext";
import type { LiveNewsArticle } from "../page";

export default function NewsDetailPage() {
  const params = useParams<{ slug: string }>();
  const slug = String(params?.slug || "");
  const { locale } = useApp();
  const [article, setArticle] = useState<LiveNewsArticle | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setNotFound(false);
      try {
        const res = await fetch("/api/v1/news", { cache: "no-store" });
        const json = await res.json();
        if (!active) return;
        const list: LiveNewsArticle[] = Array.isArray(json?.data) ? json.data : [];
        const match = list.find((a) => a.slug === slug);
        if (!match) setNotFound(true);
        else setArticle(match);
      } catch {
        if (active) setNotFound(true);
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [slug]);

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-[#FFB800]" />
      </div>
    );
  }

  if (notFound || !article) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center space-y-4">
        <AlertTriangle className="mx-auto h-10 w-10 text-amber-400" />
        <h1 className="text-2xl font-bold text-white">Article not found</h1>
        <Link href="/news" className="inline-flex items-center gap-2 rounded-lg bg-[#FFB800] px-4 py-2 text-sm font-bold text-black">
          <ArrowLeft className="h-4 w-4" /> Back to News
        </Link>
      </div>
    );
  }

  const title = locale === "ka" ? article.titleKa : locale === "ru" ? (article.titleRu || article.titleKa) : (article.titleEn || article.titleKa);
  const content = locale === "ka" ? article.contentKa : locale === "ru" ? (article.contentRu || article.contentKa) : (article.contentEn || article.contentKa);

  return (
    <article className="mx-auto max-w-4xl px-4 py-12 sm:px-6 space-y-6">
      <Link href="/news" className="inline-flex items-center gap-2 text-sm text-zinc-400 hover:text-[#FFB800]">
        <ArrowLeft className="h-4 w-4" />
        {locale === "ka" ? "სიახლეებზე დაბრუნება" : locale === "ru" ? "Назад к новостям" : "Back to News"}
      </Link>

      <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#18181B]">
        {article.imageUrl && (
          <img src={article.imageUrl} alt={title} className="h-64 sm:h-80 w-full object-cover" />
        )}
        <div className="p-6 sm:p-10 space-y-4">
          <div className="flex flex-wrap items-center gap-3 text-xs text-zinc-400">
            <span className="rounded bg-[#FFB800]/15 px-2.5 py-0.5 font-bold uppercase text-[#FFB800]">
              {article.category}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5" />
              {new Date(article.publishedAt).toLocaleDateString()}
            </span>
            <span>• {article.authorName}</span>
          </div>
          <h1 className="text-2xl sm:text-4xl font-extrabold text-white">{title}</h1>
          <div className="pt-2 text-sm sm:text-base leading-relaxed text-zinc-300 whitespace-pre-wrap">
            {content}
          </div>
        </div>
      </div>
    </article>
  );
}
