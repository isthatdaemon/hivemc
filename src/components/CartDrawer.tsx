"use client";

import React from "react";
import { X, Plus, Minus, Trash2, ShoppingBag } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useApp } from "@/context/AppContext";

export default function CartDrawer() {
  const { t, cart, isCartOpen, setCartOpen, updateQty, removeFromCart, checkoutMock, user } = useApp();

  const totalHC = cart.reduce((sum, i) => sum + i.priceHC * i.quantity, 0);
  const totalGEL = cart.reduce((sum, i) => sum + i.priceGEL * i.quantity, 0);

  return (
    <AnimatePresence>
      {isCartOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-sm"
          onClick={() => setCartOpen(false)}
        >
          <motion.aside
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", damping: 28, stiffness: 260 }}
            onClick={(e) => e.stopPropagation()}
            className="flex h-full w-full max-w-md flex-col border-l border-white/10 bg-[#18181B]"
          >
            <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
              <div className="flex items-center gap-2">
                <ShoppingBag className="h-5 w-5 text-[#FFB800]" />
                <h3 className="text-lg font-bold text-white">{t.store.cartTitle}</h3>
              </div>
              <button
                onClick={() => setCartOpen(false)}
                className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/5 hover:text-white cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto p-6">
              {cart.length === 0 ? (
                <p className="py-16 text-center text-sm text-zinc-500">{t.store.cartEmpty}</p>
              ) : (
                cart.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#0D0D0F] p-3.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-white">{item.name}</p>
                      <p className="text-xs text-[#FFB800]">
                        {item.priceHC} HC · ₾{item.priceGEL}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => updateQty(item.id, -1)}
                        className="rounded bg-[#18181B] p-1 text-zinc-300 hover:text-white cursor-pointer"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="w-6 text-center text-sm font-semibold text-white">
                        {item.quantity}
                      </span>
                      <button
                        onClick={() => updateQty(item.id, 1)}
                        className="rounded bg-[#18181B] p-1 text-zinc-300 hover:text-white cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={() => removeFromCart(item.id)}
                        className="ml-1 rounded p-1 text-red-400 hover:bg-red-500/10 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="border-t border-white/10 p-6 space-y-3">
              {user && (
                <div className="flex justify-between text-xs text-zinc-400">
                  <span>{t.store.balance}</span>
                  <span className="font-semibold text-[#FFB800]">{user.hiveCoins} HC</span>
                </div>
              )}
              <div className="flex justify-between text-base font-bold text-white">
                <span>{t.store.total}</span>
                <span className="text-[#FFB800]">
                  {totalHC.toLocaleString()} HC (₾{totalGEL.toFixed(2)})
                </span>
              </div>
              <button
                disabled={cart.length === 0}
                onClick={checkoutMock}
                className="w-full rounded-xl bg-gradient-to-r from-[#FFB800] to-[#FF8A00] py-3 text-sm font-bold text-black hover:brightness-110 disabled:opacity-40 cursor-pointer"
              >
                {t.store.checkout}
              </button>
            </div>
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
