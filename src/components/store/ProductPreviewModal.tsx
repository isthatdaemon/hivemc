"use client";

import React from "react";
import { X, ShoppingBag, CheckCircle2, Terminal, Server, Clock, ShieldAlert, Tag } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useApp } from "@/context/AppContext";
import { STORE_BADGE_MAP, resolveProductIconUrl } from "@/lib/store/constants";

export interface PreviewableProduct {
  id: string;
  category: string;
  rankId?: string | null;
  nameEn: string;
  nameKa: string;
  descEn: string;
  descKa: string;
  priceHC: number;
  discountPriceHC: number | null;
  priceGEL: number;
  customIconUrl?: string | null;
  defaultIconKey?: string | null;
  imageUrl?: string | null;
  badges?: string[];
  targetServerId?: string | null;
  stockQuantity?: number | null;
  includedItems?: Array<{ nameEn?: string; nameKa?: string; quantity?: number }>;
  privileges?: Array<{ en?: string; ka?: string }>;
  commands?: string[];
  restrictionsEn?: string | null;
  restrictionsKa?: string | null;
  variants?: Array<{
    id: string;
    labelEn: string;
    labelKa: string;
    durationType: string;
    durationDays: number | null;
    priceHC: number;
    discountPriceHC: number | null;
    priceGEL: number;
  }>;
}

export default function ProductPreviewModal({
  product,
  selectedDuration,
  onClose,
  onPurchase,
  buying,
}: {
  product: PreviewableProduct | null;
  selectedDuration?: "monthly" | "lifetime";
  onClose: () => void;
  onPurchase: (product: PreviewableProduct, variantId?: string | null) => void;
  buying?: boolean;
}) {
  const { locale } = useApp();

  if (!product) return null;

  const name = locale === "ka" ? product.nameKa || product.nameEn : product.nameEn || product.nameKa;
  const desc = locale === "ka" ? product.descKa || product.descEn : product.descEn || product.descKa;
  const iconUrl = resolveProductIconUrl(product);
  const variant =
    selectedDuration && product.variants?.length
      ? product.variants.find((v) => v.durationType === selectedDuration) || product.variants[0]
      : product.variants?.[0];

  const baseHC = variant ? variant.priceHC : product.priceHC;
  const saleHC = variant ? variant.discountPriceHC : product.discountPriceHC;
  const displayHC = saleHC !== null && saleHC < baseHC ? saleHC : baseHC;
  const hasDiscount = saleHC !== null && saleHC < baseHC;
  const restrictions = locale === "ka" ? product.restrictionsKa || product.restrictionsEn : product.restrictionsEn;

  const monthlyVariant = product.variants?.find((v) => v.durationType === "monthly");
  const lifetimeVariant = product.variants?.find((v) => v.durationType === "lifetime");

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
        <motion.div
          initial={{ opacity: 0, scale: 0.94, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.94, y: 12 }}
          className="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl border border-[#FFB800]/30 bg-[#141417] p-6 shadow-2xl"
        >
          <button
            onClick={onClose}
            aria-label="Close preview"
            className="absolute right-4 top-4 rounded-xl border border-white/10 bg-[#18181B] p-2 text-zinc-400 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>

          {/* Header */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5 pr-10">
            <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl border border-[#FFB800]/25 bg-[#18181B] p-2">
              <img src={iconUrl} alt={name} className="h-full w-full object-contain" />
            </div>
            <div className="space-y-2">
              <div className="flex flex-wrap gap-1.5">
                <span className="rounded-lg bg-white/10 px-2.5 py-0.5 text-[10px] font-bold uppercase text-zinc-300">
                  {product.category}
                </span>
                {(product.badges || []).map((bk) => {
                  const b = STORE_BADGE_MAP[bk];
                  if (!b) return null;
                  return (
                    <span
                      key={bk}
                      className="rounded-lg border px-2.5 py-0.5 text-[10px] font-bold"
                      style={{ backgroundColor: b.bg, color: b.text, borderColor: b.border }}
                    >
                      {locale === "ka" ? b.labelKa : b.labelEn}
                    </span>
                  );
                })}
              </div>
              <h2 className="text-2xl font-extrabold text-white">{name}</h2>
            </div>
          </div>

          <p className="mt-4 text-sm leading-relaxed text-zinc-300">{desc}</p>

          {/* Server / Duration / Stock metadata */}
          <div className="mt-5 grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-white/10 bg-[#18181B] p-3">
              <p className="flex items-center gap-1.5 text-[11px] text-zinc-400">
                <Server className="h-3.5 w-3.5 text-[#FFB800]" />
                {locale === "ka" ? "სერვერი" : "Server Scope"}
              </p>
              <p className="mt-1 text-sm font-bold text-white">
                {product.targetServerId || (locale === "ka" ? "მთელი ქსელი" : "Network-Wide")}
              </p>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#18181B] p-3">
              <p className="flex items-center gap-1.5 text-[11px] text-zinc-400">
                <Clock className="h-3.5 w-3.5 text-[#FFB800]" />
                {locale === "ka" ? "ხანგრძლივობა" : "Duration"}
              </p>
              <p className="mt-1 text-sm font-bold text-white">
                {variant
                  ? locale === "ka"
                    ? variant.labelKa
                    : variant.labelEn
                  : locale === "ka"
                    ? "ერთჯერადი / სამუდამო"
                    : "One-Time / Lifetime"}
              </p>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#18181B] p-3">
              <p className="flex items-center gap-1.5 text-[11px] text-zinc-400">
                <Tag className="h-3.5 w-3.5 text-[#FFB800]" />
                {locale === "ka" ? "მარაგი" : "Availability"}
              </p>
              <p className="mt-1 text-sm font-bold text-white">
                {product.stockQuantity !== null && product.stockQuantity !== undefined
                  ? `${product.stockQuantity} left`
                  : locale === "ka"
                    ? "ულიმიტო"
                    : "Unlimited"}
              </p>
            </div>
          </div>

          {/* Monthly vs Lifetime Pricing Comparison */}
          {(monthlyVariant || lifetimeVariant) && (
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {monthlyVariant && (
                <div className="rounded-xl border border-white/10 bg-[#0D0D0F] p-3.5 flex justify-between items-center">
                  <span className="text-xs font-semibold text-zinc-300">
                    {locale === "ka" ? "თვიური (30 დღე)" : "Monthly (30 days)"}
                  </span>
                  <span className="text-sm font-extrabold text-[#FFB800]">
                    {(monthlyVariant.discountPriceHC ?? monthlyVariant.priceHC).toLocaleString()} HC
                  </span>
                </div>
              )}
              {lifetimeVariant && (
                <div className="rounded-xl border border-[#FFB800]/30 bg-[#FFB800]/10 p-3.5 flex justify-between items-center">
                  <span className="text-xs font-semibold text-[#FFB800]">
                    {locale === "ka" ? "სამუდამო" : "Lifetime"}
                  </span>
                  <span className="text-sm font-extrabold text-white">
                    {(lifetimeVariant.discountPriceHC ?? lifetimeVariant.priceHC).toLocaleString()} HC
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Included Items */}
          {product.includedItems && product.includedItems.length > 0 && (
            <div className="mt-5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#FFB800] mb-2">
                {locale === "ka" ? "მოყვება ნივთები" : "Included Items & Rewards"}
              </h3>
              <div className="grid gap-2 sm:grid-cols-2">
                {product.includedItems.map((it, idx) => (
                  <div key={idx} className="flex items-center justify-between rounded-lg border border-white/10 bg-[#18181B] px-3 py-2 text-xs">
                    <span className="text-zinc-200">{locale === "ka" ? it.nameKa || it.nameEn : it.nameEn || it.nameKa}</span>
                    {it.quantity && <span className="font-bold text-[#FFB800]">×{it.quantity}</span>}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Privileges */}
          {product.privileges && product.privileges.length > 0 && (
            <div className="mt-5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#FFB800] mb-2">
                {locale === "ka" ? "პრივილეგიები" : "Rank Privileges"}
              </h3>
              <ul className="space-y-1.5">
                {product.privileges.map((priv, idx) => (
                  <li key={idx} className="flex items-start gap-2 text-sm text-zinc-200">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#22C55E]" />
                    <span>{locale === "ka" ? priv.ka || priv.en : priv.en || priv.ka}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Commands */}
          {product.commands && product.commands.length > 0 && (
            <div className="mt-5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#FFB800] mb-2 flex items-center gap-1.5">
                <Terminal className="h-3.5 w-3.5" />
                {locale === "ka" ? "ხელმისაწვდომი ბრძანებები" : "Available Commands"}
              </h3>
              <div className="flex flex-wrap gap-1.5">
                {product.commands.map((cmd, idx) => (
                  <code key={idx} className="rounded-lg border border-white/10 bg-[#0D0D0F] px-2.5 py-1 text-xs text-[#7DD3FC]">
                    {cmd}
                  </code>
                ))}
              </div>
            </div>
          )}

          {/* Restrictions */}
          {restrictions && (
            <div className="mt-5 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200 flex items-start gap-2">
              <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5 text-amber-400" />
              <span>{restrictions}</span>
            </div>
          )}

          {/* Footer Price & Buy CTA */}
          <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-5">
            <div>
              <div className="flex items-baseline gap-2">
                <span className="text-2xl font-extrabold text-[#FFB800]">
                  {displayHC.toLocaleString()} HC
                </span>
                {hasDiscount && (
                  <span className="text-sm text-zinc-500 line-through">
                    {baseHC.toLocaleString()} HC
                  </span>
                )}
              </div>
              <p className="text-xs text-zinc-400">≈ {(displayHC / 100).toFixed(2)} GEL</p>
            </div>
            <button
              onClick={() => onPurchase(product, variant?.id || null)}
              disabled={buying}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#FFB800] to-[#FF8A00] px-6 py-3 text-sm font-bold text-black hover:brightness-110 cursor-pointer disabled:opacity-60"
            >
              <ShoppingBag className="h-4 w-4" />
              {locale === "ka" ? "შეძენა" : "Purchase Now"}
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
