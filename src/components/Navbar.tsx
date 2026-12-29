"use client";

import React, { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { Menu, X, ShoppingBag, User, Globe } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useApp } from "@/context/AppContext";
import { SITE_CONFIG } from "@/data/mockData";
import type { Locale } from "@/types";

export default function Navbar() {
  const { t, locale, setLocale, user, setAuthModal, cart, setCartOpen } = useApp();
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = [
    { href: "/", label: t.nav.home },
    { href: "/servers", label: t.nav.servers },
    { href: "/store", label: t.nav.store },
    { href: "/news", label: t.nav.news },
    { href: "/rules", label: t.nav.rules },
    { href: "/faq", label: t.nav.faq },
  ];

  const cartCount = cart.reduce((sum, i) => sum + i.quantity, 0);

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-[#0D0D0F]/90 backdrop-blur-md">
      <div className="mx-auto flex h-18 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link href="/" className="flex items-center gap-3 shrink-0">
          <Image
            src="/images/logo.png"
            alt="Hive Modded MC Logo"
            width={40}
            height={40}
            className="h-10 w-10 rounded-lg object-contain"
            priority
          />
          <span className="font-bold tracking-tight text-white hidden sm:inline text-lg">
            Hive <span className="text-[#FFB800]">Modded MC</span>
          </span>
        </Link>

        <nav className="hidden lg:flex items-center gap-1">
          {navItems.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                  active
                    ? "bg-[#FFB800]/15 text-[#FFB800]"
                    : "text-zinc-300 hover:text-white hover:bg-white/5"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
          <a
            href={SITE_CONFIG.discordUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="px-3 py-2 rounded-lg text-sm font-medium text-[#8B9DFF] hover:bg-[#5865F2]/15 transition-colors"
          >
            {t.nav.discord}
          </a>
        </nav>

        <div className="flex items-center gap-2">
          <div className="hidden sm:flex items-center gap-1 rounded-lg border border-white/10 bg-[#18181B] p-1">
            <Globe className="h-3.5 w-3.5 text-zinc-400 ml-1" />
            {(["ka", "en", "ru"] as Locale[]).map((loc) => (
              <button
                key={loc}
                onClick={() => setLocale(loc)}
                className={`px-2 py-1 text-xs font-semibold uppercase rounded transition-colors cursor-pointer ${
                  locale === loc
                    ? "bg-[#FFB800] text-black"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                {loc}
              </button>
            ))}
          </div>

          <button
            onClick={() => setCartOpen(true)}
            aria-label={t.nav.cart}
            className="relative flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-[#18181B] text-zinc-200 hover:border-[#FFB800]/50 cursor-pointer"
          >
            <ShoppingBag className="h-4 w-4" />
            {cartCount > 0 && (
              <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#FFB800] px-1 text-[10px] font-bold text-black">
                {cartCount}
              </span>
            )}
          </button>

          {user ? (
            <Link
              href="/dashboard"
              className="hidden sm:flex items-center gap-2 rounded-lg border border-[#FFB800]/40 bg-[#18181B] px-3 py-2 text-sm font-semibold text-[#FFB800] hover:bg-[#FFB800]/10"
            >
              <User className="h-4 w-4" />
              <span>{user.username}</span>
            </Link>
          ) : (
            <div className="hidden sm:flex items-center gap-2">
              <button
                onClick={() => setAuthModal("login")}
                className="rounded-lg border border-white/15 bg-[#18181B] px-3.5 py-2 text-sm font-medium text-white hover:border-[#FFB800]/50 cursor-pointer"
              >
                {t.nav.login}
              </button>
              <button
                onClick={() => setAuthModal("register")}
                className="rounded-lg bg-gradient-to-r from-[#FFB800] to-[#FF8A00] px-4 py-2 text-sm font-bold text-black shadow-lg shadow-[#FFB800]/20 hover:brightness-110 cursor-pointer"
              >
                {t.nav.register}
              </button>
            </div>
          )}

          <button
            onClick={() => setMobileOpen(!mobileOpen)}
            aria-label="Toggle Menu"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-[#18181B] text-white lg:hidden cursor-pointer"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden border-t border-white/10 bg-[#0D0D0F] lg:hidden"
          >
            <div className="space-y-1 px-4 py-4">
              {navItems.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className="block rounded-lg px-3 py-2.5 text-sm font-medium text-zinc-200 hover:bg-white/5"
                >
                  {item.label}
                </Link>
              ))}
              <a
                href={SITE_CONFIG.discordUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="block rounded-lg px-3 py-2.5 text-sm font-medium text-[#8B9DFF]"
              >
                {t.nav.discord}
              </a>
              <div className="flex gap-2 pt-3 border-t border-white/10">
                {(["ka", "en", "ru"] as Locale[]).map((loc) => (
                  <button
                    key={loc}
                    onClick={() => setLocale(loc)}
                    className={`flex-1 rounded-lg py-2 text-xs font-bold uppercase ${
                      locale === loc ? "bg-[#FFB800] text-black" : "bg-[#18181B] text-zinc-400"
                    }`}
                  >
                    {loc}
                  </button>
                ))}
              </div>
              {!user ? (
                <div className="flex gap-2 pt-2">
                  <button
                    onClick={() => {
                      setMobileOpen(false);
                      setAuthModal("login");
                    }}
                    className="flex-1 rounded-lg border border-white/15 bg-[#18181B] py-2.5 text-sm font-semibold text-white"
                  >
                    {t.nav.login}
                  </button>
                  <button
                    onClick={() => {
                      setMobileOpen(false);
                      setAuthModal("register");
                    }}
                    className="flex-1 rounded-lg bg-[#FFB800] py-2.5 text-sm font-bold text-black"
                  >
                    {t.nav.register}
                  </button>
                </div>
              ) : (
                <Link
                  href="/dashboard"
                  onClick={() => setMobileOpen(false)}
                  className="block w-full rounded-lg bg-[#FFB800] py-2.5 text-center text-sm font-bold text-black"
                >
                  {t.nav.dashboard} ({user.username})
                </Link>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
