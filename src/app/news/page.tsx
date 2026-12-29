"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Newspaper, Loader2, AlertTriangle, Star, Calendar } from "lucide-react";
import { useApp } from "@/context/AppContext";

export interface LiveNewsArticle {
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
  isFeatured: boolean;
  publishedAt: string;
}

export default function NewsPage() {
  const { t, locale } = useApp();
  const [articles, setArticles] = useState<LiveNewsArticle[]>([]);
  const [category, setCategory] = useState("all");
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setErrorMsg(null);
      try {
        const res = await fetch("/api/v1/news", { cache: "no-store" });
        const json = await res.json();
        if (!active) return;
        if (!res.ok || !json?.ok) {
          setErrorMsg(json?.error?.message || "Failed to load news.");
          setArticles([]);
        } else {
          setArticles(Array.isArray(json.data) ? json.data : []);
        }
      } catch (err) {
        if (active) setErrorMsg(err instanceof Error ? err.message : "Failed to load news.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  const getTitle = (a: LiveNewsArticle) =>
    locale === "ka" ? a.titleKa : locale === "ru" ? (a.titleRu || a.titleKa) : (a.titleEn || a.titleKa);
  const getExcerpt = (a: LiveNewsArticle) =>
    locale === "ka" ? a.excerptKa : locale === "ru" ? (a.excerptRu || a.excerptKa) : (a.excerptEn || a.excerptKa);

  const filtered = articles.filter((a) => category === "all" || a.category === category);

  return (
    <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 space-y-8">
      <div>
        <p className="text-xs font-bold tracking-widest text-[#FFB800] uppercase">{t.news.eyebrow}</p>
        <h1 className="mt-2 text-4xl font-extrabold text-white">{t.news.title}</h1>
        <p className="mt-2 text-zinc-400">{t.news.subtitle}</p>
      </div>

      <div className="flex flex-wrap gap-2">
        {["all", "announcements", "updates", "events", "maintenance"].map((cat) => (
          <button
            key={cat}
            onClick={() => setCategory(cat)}
            className={`rounded-xl px-4 py-2 text-xs font-bold uppercase cursor-pointer ${
              category === cat
                ? "bg-[#FFB800] text-black"
                : "border border-white/10 bg-[#18181B] text-zinc-300 hover:text-white"
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-[#FFB800]" />
        </div>
      ) : errorMsg ? (
        <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-8 text-center text-sm text-rose-200 space-y-2">
          <AlertTriangle className="mx-auto h-6 w-6 text-rose-400" />
          <p>{errorMsg}</p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-white/10 bg-[#18181B] p-12 text-center text-sm text-zinc-400">
          {locale === "ka"
            ? "სიახლეები ჯერ არ არის გამოქვეყნებული."
            : locale === "ru"
            ? "Новости пока не опубликованы."
            : "No published news articles yet."}
        </div>
      ) : (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((a) => (
            <Link
              key={a.id}
              href={`/news/${a.slug}`}
              className="group overflow-hidden rounded-2xl border border-white/10 bg-[#18181B] flex flex-col hover:border-[#FFB800]/50 transition"
            >
              {a.imageUrl ? (
                <img src={a.imageUrl} alt={getTitle(a)} className="h-44 w-full object-cover" />
              ) : (
                <div className="flex h-44 w-full items-center justify-center bg-[#0D0D0F] text-[#FFB800]">
                  <Newspaper className="h-10 w-10 opacity-50" />
                </div>
              )}
              <div className="flex flex-1 flex-col p-5 space-y-2">
                <div className="flex items-center justify-between gap-2 text-[10px] font-bold uppercase">
                  <span className="rounded bg-[#FFB800]/15 px-2 py-0.5 text-[#FFB800]">{a.category}</span>
                  {a.isFeatured && <Star className="h-3.5 w-3.5 text-[#FFB800] fill-[#FFB800]" />}
                </div>
                <h2 className="text-lg font-bold text-white group-hover:text-[#FFB800] transition">
                  {getTitle(a)}
                </h2>
                <p className="flex-1 text-xs text-zinc-400 line-clamp-3">{getExcerpt(a)}</p>
                <div className="flex items-center gap-1.5 pt-2 text-[11px] text-zinc-500">
                  <Calendar className="h-3.5 w-3.5" />
                  {new Date(a.publishedAt).toLocaleDateString()} • {a.authorName}
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
