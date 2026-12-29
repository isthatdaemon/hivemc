"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
import { Check, Coins, Crown, Key, Lock, Shield, Sparkles, User, Wand2, Loader2, Tag, Clock } from "lucide-react";
import { RANKS } from "@/data/mockData";
import { useApp } from "@/context/AppContext";
import RankBadge from "@/components/RankBadge";
import { BrandLoader } from "@/components/PageLoader";
import { purchaseProductAction } from "@/actions/store";
import type { StoreCategory } from "@/types";

interface LiveVariant {
  id: string;
  productId: string;
  labelKa: string;
  labelEn: string;
  labelRu: string;
  durationType: "monthly" | "lifetime" | "temporary" | "one_time";
  durationDays: number | null;
  priceHC: number;
  discountPriceHC: number | null;
  priceGEL: number;
}

interface LiveProduct {
  id: string;
  category: StoreCategory;
  rankId: string | null;
  nameKa: string;
  nameEn: string;
  nameRu: string;
  descKa: string;
  descEn: string;
  descRu: string;
  imageUrl: string | null;
  priceHC: number;
  discountPriceHC: number | null;
  priceGEL: number;
  badge: string | null;
  purchaseType: string;
  targetServerId: string | null;
  stockQuantity: number | null;
  variants: LiveVariant[];
}

export default function StorePage() {
  const { t, locale, user, authLoading, setAuthModal, pushToast } = useApp();
  const [cat, setCat] = useState<StoreCategory>("ranks");
  const [durationMode, setDurationMode] = useState<"monthly" | "lifetime">("lifetime");
  const [products, setProducts] = useState<LiveProduct[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [buyingId, setBuyingId] = useState<string | null>(null);

  useEffect(() => {
    if (!authLoading && !user) {
      setAuthModal("login");
    }
  }, [authLoading, user, setAuthModal]);

  useEffect(() => {
    let active = true;
    async function loadCatalog() {
      setLoadingProducts(true);
      try {
        const res = await fetch("/api/v1/store/products", { cache: "no-store" });
        const json = await res.json();
        if (active && json?.ok && Array.isArray(json.data)) {
          setProducts(json.data);
        }
      } catch {
        // leave empty on error rather than showing stale disabled products
      } finally {
        if (active) setLoadingProducts(false);
      }
    }
    loadCatalog();
    return () => {
      active = false;
    };
  }, []);

  if (authLoading) return <BrandLoader />;

  if (!user) {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center justify-center px-4 py-24 text-center space-y-5">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-[#FFB800]/30 bg-[#18181B] text-[#FFB800]">
          <Lock className="h-7 w-7" />
        </div>
        <h1 className="text-2xl font-extrabold text-white">{t.store.title}</h1>
        <p className="text-sm text-zinc-400">{t.auth.storeRestricted}</p>
        <button
          onClick={() => setAuthModal("login")}
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#FFB800] to-[#FF8A00] px-6 py-3 text-sm font-bold text-black cursor-pointer"
        >
          <User className="h-4 w-4" />
          {t.nav.account}
        </button>
      </div>
    );
  }

  const tabs: { id: StoreCategory; label: string }[] = [
    { id: "ranks", label: t.store.categories.ranks },
    { id: "coins", label: t.store.categories.coins },
    { id: "keys", label: t.store.categories.keys },
    { id: "cosmetics", label: t.store.categories.cosmetics },
    { id: "services", label: t.store.categories.services },
  ];

  const getName = (p: LiveProduct) =>
    locale === "ka" ? p.nameKa : locale === "ru" ? p.nameRu : p.nameEn;
  const getDesc = (p: LiveProduct) =>
    locale === "ka" ? p.descKa : locale === "ru" ? p.descRu : p.descEn;

  const handleBuy = async (p: LiveProduct, variantId?: string | null) => {
    setBuyingId(p.id);
    const res = await purchaseProductAction(p.id, variantId || null);
    setBuyingId(null);
    if (!res.ok) {
      pushToast(res.message || res.code || "Purchase failed", "error");
      return;
    }
    pushToast(
      locale === "ka"
        ? "შენაძენი წარმატებულია! მიწოდება დაიწყო."
        : locale === "ru"
        ? "Покупка успешна! Доставка поставлена в очередь."
        : "Purchase successful! In-game delivery queued.",
      "success"
    );
    // Refresh live catalog in case stock changed
    const refresh = await fetch("/api/v1/store/products", { cache: "no-store" });
    const json = await refresh.json();
    if (json?.ok && Array.isArray(json.data)) setProducts(json.data);
  };

  const filtered = products.filter((p) => p.category === cat);

  return (
    <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold tracking-widest text-[#FFB800] uppercase">{t.store.eyebrow}</p>
          <h1 className="mt-2 text-4xl font-extrabold text-white">{t.store.title}</h1>
          <p className="mt-2 text-zinc-400">{t.store.subtitle}</p>
        </div>
        <div className="flex items-center gap-3 rounded-2xl border border-[#FFB800]/30 bg-[#18181B] px-4 py-2.5 text-sm">
          <Image src="/images/hive-coin.jpg" alt="Hive Coin" width={28} height={28} className="h-7 w-7 rounded-full object-cover" />
          <div>
            <p className="text-[11px] text-zinc-400">{t.store.rateNote}</p>
            <p className="font-bold text-[#FFB800]">
              {t.store.balance}: {user.hiveCoins.toLocaleString()} HC
            </p>
          </div>
        </div>
      </div>

      {/* Category tabs + Monthly/Lifetime toggle for Ranks */}
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap gap-2">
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

        {cat === "ranks" && (
          <div className="inline-flex items-center rounded-xl border border-white/10 bg-[#18181B] p-1">
            <button
              onClick={() => setDurationMode("monthly")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold transition cursor-pointer ${
                durationMode === "monthly" ? "bg-[#FFB800] text-black" : "text-zinc-300 hover:text-white"
              }`}
            >
              <Clock className="h-3.5 w-3.5" />
              {locale === "ka" ? "თვიური (30 დღე)" : locale === "ru" ? "Месяц (30 дн.)" : "Monthly (30d)"}
            </button>
            <button
              onClick={() => setDurationMode("lifetime")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold transition cursor-pointer ${
                durationMode === "lifetime" ? "bg-[#FFB800] text-black" : "text-zinc-300 hover:text-white"
              }`}
            >
              <Crown className="h-3.5 w-3.5" />
              {locale === "ka" ? "სამუდამო" : locale === "ru" ? "Навсегда" : "Lifetime"}
            </button>
          </div>
        )}
      </div>

      {loadingProducts ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-[#FFB800]" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-white/10 bg-[#18181B] p-12 text-center text-sm text-zinc-400">
          {locale === "ka"
            ? "ამ კატეგორიაში ამჟამად აქტიური პროდუქტები არ არის."
            : locale === "ru"
            ? "В этой категории сейчас нет активных товаров."
            : "No active products are currently available in this category."}
        </div>
      ) : cat === "ranks" ? (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((prod) => {
            const rankMeta = RANKS.find(
              (r) => r.id.toLowerCase() === (prod.rankId || prod.id.replace("rank-", "")).toLowerCase()
            );
            const variant = prod.variants.find((v) => v.durationType === durationMode);
            const baseHC = variant ? variant.priceHC : prod.priceHC;
            const saleHC = variant ? variant.discountPriceHC : prod.discountPriceHC;
            const displayHC = saleHC !== null && saleHC < baseHC ? saleHC : baseHC;
            const hasDiscount = saleHC !== null && saleHC < baseHC;
            const color = rankMeta?.color || "#FFB800";

            return (
              <div
                key={prod.id}
                className={`relative flex flex-col rounded-2xl border bg-[#18181B] p-6 ${
                  rankMeta?.topTier
                    ? "border-[#FFB800] gold-glow"
                    : rankMeta?.popular
                    ? "border-[#FF8A00]/70"
                    : "border-white/10"
                }`}
              >
                {hasDiscount && (
                  <span className="absolute -top-3 left-5 inline-flex items-center gap-1 rounded-full bg-rose-500 px-2.5 py-0.5 text-[11px] font-bold text-white">
                    <Tag className="h-3 w-3" />
                    -{Math.round(((baseHC - displayHC) / baseHC) * 100)}%
                  </span>
                )}
                {(rankMeta?.popular || rankMeta?.topTier) && (
                  <span
                    className="absolute -top-3 right-5 rounded-full px-3 py-1 text-[11px] font-bold text-black"
                    style={{ backgroundColor: color }}
                  >
                    {rankMeta.topTier ? t.store.topTier : t.store.popular}
                  </span>
                )}
                <RankBadge color={color} name={rankMeta?.name || getName(prod)} />
                <p className="mt-3 text-sm text-zinc-400">{getDesc(prod) || rankMeta?.description[locale]}</p>
                <div className="my-5 flex items-baseline gap-2">
                  <span className="text-3xl font-extrabold text-white">{displayHC.toLocaleString()} HC</span>
                  {hasDiscount && (
                    <span className="text-sm text-zinc-500 line-through">{baseHC.toLocaleString()} HC</span>
                  )}
                  <span className="text-xs text-zinc-400">
                    / {durationMode === "monthly" ? "30d" : locale === "ka" ? "სამუდამო" : locale === "ru" ? "навсегда" : "lifetime"}
                  </span>
                </div>
                <ul className="mb-6 flex-1 space-y-2 text-sm text-zinc-300">
                  {(rankMeta?.perks || []).map((p, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <Check className="mt-0.5 h-4 w-4 shrink-0" style={{ color }} />
                      <span>{p[locale]}</span>
                    </li>
                  ))}
                </ul>
                <button
                  disabled={buyingId === prod.id}
                  onClick={() => handleBuy(prod, variant?.id || null)}
                  className="flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-bold text-black transition hover:brightness-110 disabled:opacity-50 cursor-pointer"
                  style={{ backgroundColor: color }}
                >
                  {buyingId === prod.id && <Loader2 className="h-4 w-4 animate-spin" />}
                  {t.store.buy}
                </button>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((prod) => {
            const hasDiscount = prod.discountPriceHC !== null && prod.discountPriceHC < prod.priceHC;
            const displayHC = hasDiscount ? prod.discountPriceHC! : prod.priceHC;
            const Icon = cat === "keys" ? Key : cat === "cosmetics" ? Sparkles : cat === "services" ? Shield : Coins;
            return (
              <div key={prod.id} className="relative flex flex-col rounded-2xl border border-white/10 bg-[#18181B] p-6">
                {hasDiscount && (
                  <span className="absolute -top-3 left-5 inline-flex items-center gap-1 rounded-full bg-rose-500 px-2.5 py-0.5 text-[11px] font-bold text-white">
                    <Tag className="h-3 w-3" />
                    -{Math.round(((prod.priceHC - displayHC) / prod.priceHC) * 100)}%
                  </span>
                )}
                <div className="mb-4 flex items-center justify-between">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/5 text-[#FFB800]">
                    <Icon className="h-5 w-5" />
                  </div>
                  {prod.stockQuantity !== null && (
                    <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-semibold text-zinc-300">
                      Stock: {prod.stockQuantity}
                    </span>
                  )}
                </div>
                <h3 className="text-lg font-bold text-white">{getName(prod)}</h3>
                <p className="mt-1.5 flex-1 text-sm text-zinc-400">{getDesc(prod)}</p>
                <div className="my-4 flex items-baseline gap-2">
                  <span className="text-2xl font-extrabold text-white">{displayHC.toLocaleString()} HC</span>
                  {hasDiscount && (
                    <span className="text-sm text-zinc-500 line-through">{prod.priceHC.toLocaleString()} HC</span>
                  )}
                  <span className="text-xs text-zinc-400">₾{prod.priceGEL}</span>
                </div>
                <button
                  disabled={buyingId === prod.id}
                  onClick={() => handleBuy(prod, null)}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#FFB800] py-2.5 text-sm font-bold text-black hover:brightness-110 disabled:opacity-50 cursor-pointer"
                >
                  {buyingId === prod.id && <Loader2 className="h-4 w-4 animate-spin" />}
                  {t.store.buy}
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
