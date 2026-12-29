"use client";

import React, { useState } from "react";
import { ChevronDown } from "lucide-react";
import { RULE_CATEGORIES } from "@/data/mockData";
import { useApp } from "@/context/AppContext";

export default function RulesPage() {
  const { t, locale } = useApp();
  const [openId, setOpenId] = useState<string>("general");

  return (
    <div className="mx-auto max-w-4xl px-4 py-14 space-y-8">
      <div>
        <p className="text-xs font-bold tracking-widest text-[#FFB800] uppercase">{t.rules.eyebrow}</p>
        <h1 className="mt-2 text-4xl font-extrabold text-white">{t.rules.title}</h1>
        <p className="mt-2 text-zinc-400">{t.rules.subtitle}</p>
      </div>
      <div className="space-y-3">
        {RULE_CATEGORIES.map((cat) => {
          const isOpen = openId === cat.id;
          return (
            <div key={cat.id} className="overflow-hidden rounded-2xl border border-white/10 bg-[#18181B]">
              <button
                onClick={() => setOpenId(isOpen ? "" : cat.id)}
                className="flex w-full items-center justify-between px-6 py-4 text-left font-bold text-white cursor-pointer"
              >
                <span>{cat.title[locale]}</span>
                <ChevronDown className={`h-5 w-5 text-[#FFB800] transition ${isOpen ? "rotate-180" : ""}`} />
              </button>
              {isOpen && (
                <div className="border-t border-white/10 px-6 py-4 space-y-3">
                  {cat.rules.map((r) => (
                    <div key={r.code} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#0D0D0F] p-3.5 text-sm">
                      <p className="text-zinc-200"><span className="mr-2 font-mono font-bold text-[#FFB800]">{r.code}</span>{r.text[locale]}</p>
                      <span className="rounded bg-red-500/15 px-2 py-0.5 text-xs text-red-300">{r.punishment[locale]}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
