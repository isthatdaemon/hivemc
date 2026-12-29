"use client";

import React from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { ArrowLeft } from "lucide-react";
import { NEWS_ARTICLES } from "@/data/mockData";
import { useApp } from "@/context/AppContext";

export default function NewsArticlePage() {
  const params = useParams<{ slug: string }>();
  const { t, locale } = useApp();
  const article = NEWS_ARTICLES.find((a) => a.slug === params?.slug) || NEWS_ARTICLES[0];

  return (
    <article className="mx-auto max-w-3xl px-4 py-12 space-y-6">
      <Link href="/news" className="inline-flex items-center gap-2 text-sm text-[#FFB800] hover:underline">
        <ArrowLeft className="h-4 w-4" /> {t.nav.news}
      </Link>
      <div className="relative h-72 overflow-hidden rounded-3xl border border-white/10">
        <Image src={article.image} alt={article.title[locale]} fill className="object-cover" />
      </div>
      <div className="flex items-center gap-3 text-xs text-zinc-400">
        <span className="rounded bg-[#FFB800]/15 px-2.5 py-1 font-semibold text-[#FFB800]">{t.news[article.category]}</span>
        <span>{article.date}</span>
        <span>{article.author}</span>
      </div>
      <h1 className="text-3xl font-extrabold text-white sm:text-4xl">{article.title[locale]}</h1>
      <div className="space-y-4 text-zinc-300 leading-relaxed">
        {article.content.map((p, i) => (
          <p key={i}>{p[locale]}</p>
        ))}
      </div>
    </article>
  );
}
