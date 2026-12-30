"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
import { Crown, Eye, Lock, User, Loader2, Tag, Clock, ShoppingBag, Star } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { BrandLoader } from "@/components/PageLoader";
import { purchaseProductAction } from "@/actions/store";
import { STORE_BADGE_MAP, resolveProductIconUrl } from "@/lib/store/constants";
import ProductPreviewModal, { type PreviewableProduct } from "@/components/store/ProductPreviewModal";
import type { StoreCategory } from "@/types";

interface LiveVariant {
  id: string;
  productId: string;
  labelKa: string;
  labelEn: string;
  durationType: "monthly" | "lifetime" | "temporary" | "one_time";
  durationDays: number | null;
  priceHC: number;
  discountPriceHC: number | null;
  priceGEL: number;
}

interface LiveProduct extends PreviewableProduct {
  category: StoreCategory;
  isFeatured: boolean;
  displayPriority: number;
  purchaseType: string;
  variants: LiveVariant[];
}

export default function StorePage() {
  const { t, locale, user, authLoading, setAuthModal, pushToast } = useApp();
  const [cat, setCat] = useState<StoreCategory>("ranks");
  const [durationMode, setDurationMode] = useState<"monthly" | "lifetime">("lifetime");
  const [products, setProducts] = useState<LiveProduct[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [buyingId, setBuyingId] = useState<string | null>(null);
  const [previewProduct, setPreviewProduct] = useState<LiveProduct | null>(null);

  useEffect(() => {
    if (!authLoading && !user) {
      setAuthModal("login");
    }
  }, [authLoading, user, setAuthModal]);

  const loadCatalog = async () => {
    setLoadingProducts(true);
    try {
      const res = await fetch("/api/v1/store/products", { cache: "no-store" });
      const json = await res.json();
      if (json?.ok && Array.isArray(json.data)) {
        setProducts(json.data);
      }
    } catch {
      // show empty state cleanly
    } finally {
      setLoadingProducts(false);
    }
  };

  useEffect(() => {
    void loadCatalog();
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

  const getName = (p: LiveProduct) => (locale === "ka" ? p.nameKa || p.nameEn : p.nameEn || p.nameKa);
  const getDesc = (p: LiveProduct) => (locale === "ka" ? p.descKa || p.descEn : p.descEn || p.descKa);

  const handleBuy = async (p: PreviewableProduct, variantId?: string | null) => {
    setBuyingId(p.id);
    const res = await purchaseProductAction(p.id, variantId || null);
    setBuyingId(null);
    if (!res.ok) {
      pushToast(res.message || res.code || "Purchase failed", "error");
      return;
    }
    setPreviewProduct(null);
    pushToast(
      locale === "ka"
        ? "შენაძენი წარმატებულია! მიწოდება დაიწყო."
        : "Purchase successful! In-game delivery queued.",
      "success"
    );
    void loadCatalog();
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
          <Image src="/images/store-icons/hive-coins.png" alt="Hive Coin" width={28} height={28} className="h-7 w-7 object-contain" />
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
              {locale === "ka" ? "თვიური (30 დღე)" : "Monthly (30d)"}
            </button>
            <button
              onClick={() => setDurationMode("lifetime")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold transition cursor-pointer ${
                durationMode === "lifetime" ? "bg-[#FFB800] text-black" : "text-zinc-300 hover:text-white"
              }`}
            >
              <Crown className="h-3.5 w-3.5" />
              {locale === "ka" ? "სამუდამო" : "Lifetime"}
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
            : "No active products are currently available in this category."}
        </div>
      ) : (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((prod) => {
            const variant =
              cat === "ranks" ? prod.variants.find((v) => v.durationType === durationMode) : undefined;
            const baseHC = variant ? variant.priceHC : prod.priceHC;
            const saleHC = variant ? variant.discountPriceHC : prod.discountPriceHC;
            const displayHC = saleHC !== null && saleHC < baseHC ? saleHC : baseHC;
            const hasDiscount = saleHC !== null && saleHC < baseHC;
            const iconUrl = resolveProductIconUrl(prod);

            return (
              <div
                key={prod.id}
                className={`relative flex flex-col rounded-2xl border bg-[#18181B] p-6 transition hover:-translate-y-0.5 ${
                  prod.isFeatured ? "border-[#FFB800] gold-glow" : "border-white/10 hover:border-[#FFB800]/40"
                }`}
              >
                {/* Admin-assigned badges & discount pill */}
                <div className="absolute -top-3 left-4 right-4 flex flex-wrap items-center justify-between gap-1.5 pointer-events-none">
                  <div className="flex flex-wrap gap-1">
                    {hasDiscount && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-rose-500 px-2.5 py-0.5 text-[10px] font-bold text-white">
                        <Tag className="h-2.5 w-2.5" />
                        -{Math.round(((baseHC - displayHC) / baseHC) * 100)}%
                      </span>
                    )}
                    {prod.isFeatured && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#FFB800] px-2.5 py-0.5 text-[10px] font-bold text-black">
                        <Star className="h-2.5 w-2.5 fill-black" />
                        {locale === "ka" ? "გამორჩეული" : "Featured"}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {(prod.badges || []).slice(0, 2).map((bk) => {
                      const b = STORE_BADGE_MAP[bk];
                      if (!b) return null;
                      return (
                        <span
                          key={bk}
                          className="rounded-full border px-2.5 py-0.5 text-[10px] font-bold backdrop-blur-sm"
                          style={{ backgroundColor: b.bg, color: b.text, borderColor: b.border }}
                        >
                          {locale === "ka" ? b.labelKa : b.labelEn}
                        </span>
                      );
                    })}
                  </div>
                </div>

                {/* Product Icon */}
                <div className="mt-2 mb-4 flex items-center gap-4">
                  <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-white/10 bg-[#0D0D0F] p-2">
                    <img src={iconUrl} alt={getName(prod)} className="h-full w-full object-contain" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-lg font-extrabold text-white truncate">{getName(prod)}</h3>
                    {prod.targetServerId && (
                      <p className="text-[11px] font-semibold text-[#FFB800]">{prod.targetServerId}</p>
                    )}
                  </div>
                </div>

                <p className="flex-1 text-sm text-zinc-400 leading-relaxed line-clamp-3">
                  {getDesc(prod)}
                </p>

                {/* Price */}
                <div className="mt-5 flex items-baseline justify-between border-t border-white/10 pt-4">
                  <div className="flex items-baseline gap-2">
                    <span className="text-2xl font-extrabold text-[#FFB800]">
                      {displayHC.toLocaleString()} HC
                    </span>
                    {hasDiscount && (
                      <span className="text-xs text-zinc-500 line-through">
                        {baseHC.toLocaleString()} HC
                      </span>
                    )}
                  </div>
                  <span className="text-xs text-zinc-500">≈ {(displayHC / 100).toFixed(2)} ₾</span>
                </div>

                {/* Preview & Buy buttons */}
                <div className="mt-4 flex gap-2">
                  <button
                    onClick={() => setPreviewProduct(prod)}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-[#0D0D0F] py-2.5 text-xs font-bold text-white hover:border-[#FFB800]/50 cursor-pointer"
                  >
                    <Eye className="h-3.5 w-3.5 text-[#FFB800]" />
                    {locale === "ka" ? "წინასწარ ნახვა" : "Preview"}
                  </button>
                  <button
                    onClick={() => void handleBuy(prod, variant?.id || null)}
                    disabled={buyingId === prod.id}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#FFB800] to-[#FF8A00] py-2.5 text-xs font-bold text-black hover:brightness-110 cursor-pointer disabled:opacity-60"
                  >
                    {buyingId === prod.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <ShoppingBag className="h-3.5 w-3.5" />
                    )}
                    {t.store.buy}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ProductPreviewModal
        product={previewProduct}
        selectedDuration={cat === "ranks" ? durationMode : undefined}
        onClose={() => setPreviewProduct(null)}
        onPurchase={(p, vid) => void handleBuy(p, vid)}
        buying={previewProduct ? buyingId === previewProduct.id : false}
      />
    </div>
  );
}
