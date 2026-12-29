"use client";

import React, { useEffect } from "react";
import Image from "next/image";
import { X, PlusCircle, ShieldCheck } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useApp } from "@/context/AppContext";

export default function PurchaseModal() {
  const { t, user, purchaseItem, openPurchaseModal, confirmPurchaseMock, topUpMock } = useApp();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") openPurchaseModal(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [openPurchaseModal]);

  if (!purchaseItem || !user) return null;

  const isTopUp = purchaseItem.isTopUp || purchaseItem.category === "coins";
  const currentBal = user.hiveCoins;
  const remaining = isTopUp
    ? currentBal + purchaseItem.priceHC + (purchaseItem.bonusHC || 0)
    : currentBal - purchaseItem.priceHC;
  const insufficient = !isTopUp && remaining < 0;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
        onClick={() => openPurchaseModal(null)}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.94, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.94, y: 12 }}
          onClick={(e) => e.stopPropagation()}
          className="relative w-full max-w-md rounded-2xl border border-[#FFB800]/30 bg-[#18181B] p-6 shadow-2xl space-y-5"
        >
          <button
            onClick={() => openPurchaseModal(null)}
            aria-label={t.store.cancel}
            className="absolute right-4 top-4 rounded-lg p-1.5 text-zinc-400 hover:bg-white/5 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>

          <div className="flex items-center gap-3">
            <Image
              src={purchaseItem.image || "/images/hive-coin.jpg"}
              alt={purchaseItem.name}
              width={56}
              height={56}
              className="h-14 w-14 rounded-xl border border-white/10 object-cover"
            />
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#FFB800]">
                {t.store.confirmTitle}
              </p>
              <h3 className="text-lg font-extrabold text-white">{purchaseItem.name}</h3>
            </div>
          </div>

          <p className="text-sm text-zinc-300 leading-relaxed">{purchaseItem.description}</p>

          <div className="space-y-2 rounded-xl border border-white/10 bg-[#0D0D0F] p-4 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-zinc-400">{isTopUp ? t.store.topUp : t.store.buy}</span>
              <span className="font-bold text-[#FFB800]">
                {purchaseItem.priceHC.toLocaleString()} HC (₾{purchaseItem.priceGEL})
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-zinc-400">{t.store.currentBalance}</span>
              <span className="font-semibold text-white">{currentBal.toLocaleString()} HC</span>
            </div>
            <div className="flex items-center justify-between border-t border-white/10 pt-2">
              <span className="text-zinc-400">{t.store.remainingBalance}</span>
              <span className={`font-bold ${insufficient ? "text-red-400" : "text-[#22C55E]"}`}>
                {remaining.toLocaleString()} HC
              </span>
            </div>
          </div>

          {insufficient ? (
            <div className="space-y-2.5">
              <p className="text-center text-xs font-semibold text-red-400">
                {t.store.insufficient}
              </p>
              <div className="flex gap-2">
                <button
                  onClick={() => openPurchaseModal(null)}
                  className="flex-1 rounded-xl border border-white/15 py-2.5 text-sm font-semibold text-zinc-300 hover:bg-white/5 cursor-pointer"
                >
                  {t.store.cancel}
                </button>
                <button
                  onClick={() => topUpMock(Math.max(1000, Math.abs(remaining)))}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#FFB800] to-[#FF8A00] py-2.5 text-sm font-bold text-black hover:brightness-110 cursor-pointer"
                >
                  <PlusCircle className="h-4 w-4" />
                  {t.store.topUp}
                </button>
              </div>
            </div>
          ) : (
            <div className="flex gap-2">
              <button
                onClick={() => openPurchaseModal(null)}
                className="flex-1 rounded-xl border border-white/15 py-2.5 text-sm font-semibold text-zinc-300 hover:bg-white/5 cursor-pointer"
              >
                {t.store.cancel}
              </button>
              <button
                onClick={confirmPurchaseMock}
                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#FFB800] to-[#FF8A00] py-2.5 text-sm font-bold text-black hover:brightness-110 cursor-pointer"
              >
                <ShieldCheck className="h-4 w-4" />
                {t.store.confirmPurchase}
              </button>
            </div>
          )}
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
