"use client";

import React, { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Search } from "lucide-react";
import { NEWS_ARTICLES } from "@/data/mockData";
import { useApp } from "@/context/AppContext";
import type { NewsCategory } from "@/types";

export default function NewsPage() {
  const { t, locale } = useApp();
  const [cat, setCat] = useState<NewsCategory | "all">("all");
  const [q, setQ] = useState("");

  const filtered = NEWS_ARTICLES.filter((a) => {
    const matchCat = cat === "all" || a.category === cat;
    const matchQ = a.title[locale].toLowerCase().includes(q.toLowerCase()) || a.excerpt[locale].toLowerCase().includes(q.toLowerCase());
    return matchCat && matchQ;
  });

  return (
    <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 space-y-8">
      <div>
        <p className="text-xs font-bold tracking-widest text-[#FFB800] uppercase">{t.news.eyebrow}</p>
        <h1 className="mt-2 text-4xl font-extrabold text-white">{t.news.title}</h1>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap gap-2">
          {(["all", "updates", "announcements", "events", "maintenance"] as const).map((c) => (
            <button
              key={c}
              onClick={() => setCat(c)}
              className={`rounded-xl px-4 py-2 text-xs font-bold cursor-pointer ${cat === c ? "bg-[#FFB800] text-black" : "bg-[#18181B] text-zinc-300"}`}
            >
              {t.news[c]}
            </button>
          ))}
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-zinc-500" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t.news.searchPlaceholder}
            className="w-full rounded-xl border border-white/10 bg-[#18181B] py-2 pl-9 pr-3 text-sm text-white outline-none focus:border-[#FFB800]"
          />
        </div>
      </div>
      <div className="grid gap-6 md:grid-cols-3">
        {filtered.map((a) => (
          <Link key={a.slug} href={`/news/${a.slug}`} className="group overflow-hidden rounded-2xl border border-white/10 bg-[#18181B]">
            <div className="relative h-48">
              <Image src={a.image} alt={a.title[locale]} fill className="object-cover transition group-hover:scale-105" />
            </div>
            <div className="p-5 space-y-2">
              <div className="flex justify-between text-xs text-zinc-400">
                <span className="text-[#FFB800] font-semibold">{t.news[a.category]}</span>
                <span>{a.date}</span>
              </div>
              <h2 className="text-lg font-bold text-white group-hover:text-[#FFB800]">{a.title[locale]}</h2>
              <p className="text-sm text-zinc-400">{a.excerpt[locale]}</p>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
