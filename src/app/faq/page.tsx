"use client";

import React, { useState } from "react";
import { ChevronDown, Search } from "lucide-react";
import { FAQ_ITEMS } from "@/data/mockData";
import { useApp } from "@/context/AppContext";

export default function FaqPage() {
  const { t, locale } = useApp();
  const [q, setQ] = useState("");
  const [openId, setOpenId] = useState<string>("f1");

  const items = FAQ_ITEMS.filter(
    (f) => f.question[locale].toLowerCase().includes(q.toLowerCase()) || f.answer[locale].toLowerCase().includes(q.toLowerCase())
  );

  return (
    <div className="mx-auto max-w-4xl px-4 py-14 space-y-8">
      <div>
        <p className="text-xs font-bold tracking-widest text-[#FFB800] uppercase">{t.faq.eyebrow}</p>
        <h1 className="mt-2 text-4xl font-extrabold text-white">{t.faq.title}</h1>
      </div>
      <div className="relative">
        <Search className="absolute left-3.5 top-3 h-4 w-4 text-zinc-500" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={t.faq.searchPlaceholder}
          className="w-full rounded-xl border border-white/10 bg-[#18181B] py-2.5 pl-10 pr-4 text-sm text-white outline-none focus:border-[#FFB800]"
        />
      </div>
      <div className="space-y-3">
        {items.map((item) => {
          const isOpen = openId === item.id;
          return (
            <div key={item.id} className="overflow-hidden rounded-2xl border border-white/10 bg-[#18181B]">
              <button
                onClick={() => setOpenId(isOpen ? "" : item.id)}
                className="flex w-full items-center justify-between px-6 py-4 text-left font-semibold text-white cursor-pointer"
              >
                <span>{item.question[locale]}</span>
                <ChevronDown className={`h-5 w-5 text-[#FFB800] transition ${isOpen ? "rotate-180" : ""}`} />
              </button>
              {isOpen && <div className="border-t border-white/10 px-6 py-4 text-sm text-zinc-300">{item.answer[locale]}</div>}
            </div>
          );
        })}
      </div>
    </div>
  );
}
