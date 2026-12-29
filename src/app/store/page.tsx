"use client";

import React, { useState } from "react";
import { Check, Coins, Crown, Key, Shield, Sparkles, Wand2 } from "lucide-react";
import { RANKS, STORE_PRODUCTS } from "@/data/mockData";
import { useApp } from "@/context/AppContext";
import RankBadge from "@/components/RankBadge";
import type { StoreCategory } from "@/types";

export default function StorePage() {
  const { t, locale, addToCart, user } = useApp();
  const [cat, setCat] = useState<StoreCategory>("ranks");

  const tabs: { id: StoreCategory; label: string }[] = [
    { id: "ranks", label: t.store.categories.ranks },
    { id: "coins", label: t.store.categories.coins },
    { id: "keys", label: t.store.categories.keys },
    { id: "cosmetics", label: t.store.categories.cosmetics },
    { id: "services", label: t.store.categories.services },
  ];

  const iconMap = {
    coins: Coins,
    key: Key,
    sparkles: Sparkles,
    shield: Shield,
    crown: Crown,
    wand: Wand2,
    wings: Sparkles,
    package: Coins,
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold tracking-widest text-[#FFB800] uppercase">{t.store.eyebrow}</p>
          <h1 className="mt-2 text-4xl font-extrabold text-white">{t.store.title}</h1>
          <p className="mt-2 text-zinc-400">{t.store.subtitle}</p>
        </div>
        <div className="rounded-xl border border-[#FFB800]/30 bg-[#18181B] px-4 py-2.5 text-sm">
          <span className="text-zinc-400">{t.store.rateNote}</span>
          {user && (
            <span className="ml-3 font-bold text-[#FFB800]">
              {t.store.balance}: {user.hiveCoins.toLocaleString()} HC
            </span>
          )}
        </div>
      </div>

      <div className="mb-8 flex flex-wrap gap-2">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setCat(tab.id)}
            className={`rounded-xl px-4 py-2.5 text-sm font-semibold transition cursor-pointer ${
              cat === tab.id
                ? "bg-[#FFB800] text-black"
                : "border border-white/10 bg-[#18181B] text-zinc-300 hover:text-white"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {cat === "ranks" ? (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {RANKS.map((rank) => (
            <div
              key={rank.id}
              className={`relative flex flex-col rounded-2xl border bg-[#18181B] p-6 ${
                rank.topTier
                  ? "border-[#FFB800] gold-glow"
                  : rank.popular
                  ? "border-[#FF8A00]/70"
                  : "border-white/10"
              }`}
            >
              {(rank.popular || rank.topTier) && (
                <span
                  className="absolute -top-3 right-5 rounded-full px-3 py-1 text-[11px] font-bold text-black"
                  style={{ backgroundColor: rank.color }}
                >
                  {rank.topTier ? t.store.topTier : t.store.popular}
                </span>
              )}
              <RankBadge color={rank.color} name={rank.name} />
              <p className="mt-3 text-sm text-zinc-400">{rank.description[locale]}</p>
              <div className="my-5 flex items-baseline gap-2">
                <span className="text-3xl font-extrabold text-white">{rank.priceHC.toLocaleString()} HC</span>
                <span className="text-sm text-zinc-400">₾{rank.priceGEL}</span>
              </div>
              <ul className="mb-6 flex-1 space-y-2 text-sm text-zinc-300">
                {rank.perks.map((p, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <Check className="mt-0.5 h-4 w-4 shrink-0" style={{ color: rank.color }} />
                    <span>{p[locale]}</span>
                  </li>
                ))}
              </ul>
              <button
                onClick={() =>
                  addToCart({
                    id: `rank-${rank.id}`,
                    name: `${rank.name} Rank`,
                    category: "ranks",
                    priceHC: rank.priceHC,
                    priceGEL: rank.priceGEL,
                    color: rank.color,
                  })
                }
                className="w-full rounded-xl py-3 text-sm font-bold text-black transition hover:brightness-110 cursor-pointer"
                style={{ backgroundColor: rank.color }}
              >
                {t.store.addToCart}
              </button>
            </div>
          ))}
        </div>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {STORE_PRODUCTS.filter((p) => p.category === cat).map((prod) => {
            const Icon = iconMap[prod.icon];
            return (
              <div key={prod.id} className="flex flex-col rounded-2xl border border-white/10 bg-[#18181B] p-6">
                <div className="mb-4 flex items-center justify-between">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/5" style={{ color: prod.color }}>
                    <Icon className="h-5 w-5" />
                  </div>
                  {prod.badge && (
                    <span className="rounded-full bg-[#FFB800]/15 px-2.5 py-0.5 text-xs font-bold text-[#FFB800]">
                      {prod.badge}
                    </span>
                  )}
                </div>
                <h3 className="text-lg font-bold text-white">{prod.name[locale]}</h3>
                <p className="mt-1.5 flex-1 text-sm text-zinc-400">{prod.description[locale]}</p>
                <div className="my-4 flex items-baseline gap-2">
                  <span className="text-2xl font-extrabold text-white">{prod.priceHC.toLocaleString()} HC</span>
                  <span className="text-xs text-zinc-400">₾{prod.priceGEL}</span>
                </div>
                <button
                  onClick={() =>
                    addToCart({
                      id: prod.id,
                      name: prod.name[locale],
                      category: prod.category,
                      priceHC: prod.priceHC,
                      priceGEL: prod.priceGEL,
                      color: prod.color,
                    })
                  }
                  className="w-full rounded-xl bg-[#FFB800] py-2.5 text-sm font-bold text-black hover:brightness-110 cursor-pointer"
                >
                  {t.store.addToCart}
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
