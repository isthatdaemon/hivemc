"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import {
  Menu,
  X,
  User,
  Globe,
  ChevronDown,
  Check,
  ShoppingBag,
  Settings,
  LogOut,
  Download,
  HelpCircle,
  BookOpen,
  Home,
  Server,
  Newspaper,
  ScrollText,
  MoreHorizontal,
  ShieldAlert,
  Bug,
} from "lucide-react";
import NotificationBell from "@/components/NotificationBell";
import BugReportModal from "@/components/BugReportModal";
import MinecraftAvatar from "@/components/MinecraftAvatar";
import { motion, AnimatePresence } from "framer-motion";
import { useApp } from "@/context/AppContext";
import { SITE_CONFIG } from "@/data/mockData";
import type { Locale } from "@/types";

const LANGUAGES: { code: Locale; flag: string; name: string }[] = [
  { code: "ka", flag: "🇬🇪", name: "ქართული" },
  { code: "en", flag: "🇬🇧", name: "English" },
  { code: "ru", flag: "🇷🇺", name: "Русский" },
];

function DiscordIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994.021-.041.001-.09-.041-.106a13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.028zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z" />
    </svg>
    </>
  );
}

export default function Navbar() {
  const {t, locale, setLocale, user, logoutMock, setAuthModal, pushToast, activeSkinUrl, authLoading } = useApp();
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [langOpen, setLangOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [userOpen, setUserOpen] = useState(false);
  const [bugOpen, setBugOpen] = useState(false);

  const navRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        setLangOpen(false);
        setMoreOpen(false);
        setUserOpen(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setLangOpen(false);
        setMoreOpen(false);
        setUserOpen(false);
        setMobileOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onEsc);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onEsc);
    };
  }, []);

  const primaryLinks = [
    { href: "/", label: t.nav.home, icon: Home },
    { href: "/servers", label: t.nav.servers, icon: Server },
    { href: "/news", label: t.nav.news, icon: Newspaper },
    { href: "/rules", label: t.nav.rules, icon: ScrollText },
  ];

  return (
    <>
    <header
      ref={navRef}
      className="sticky top-0 z-40 h-20 border-b border-white/10 bg-[#0D0D0F]/88 backdrop-blur-md"
    >
      <div className="relative mx-auto flex h-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        {/* Mobile/Tablet spacer to keep hamburger aligned right when logo is centered */}
        <div className="h-9 w-9 shrink-0 lg:hidden" aria-hidden="true" />

        {/* Logo: centered full logo when navbar hides into hamburger (< lg), left-aligned on desktop */}
        <Link
          href="/"
          className="absolute left-1/2 -translate-x-1/2 flex items-center shrink-0 whitespace-nowrap lg:static lg:translate-x-0"
        >
          <Image
            src="/images/logo.png"
            alt="Hive Modded MC"
            width={238}
            height={68}
            className="h-10 sm:h-12 md:h-14 w-auto object-contain transition-transform duration-200 hover:scale-[1.02]"
            priority
          />
        </Link>

        {/* Center: Compact single-line navigation */}
        <nav className="hidden lg:flex items-center gap-1">
          {primaryLinks.map((item) => {
            const active = pathname === item.href;
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                  active
                    ? "bg-[#FFB800]/15 text-[#FFB800]"
                    : "text-zinc-300 hover:bg-white/5 hover:text-white"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {item.label}
              </Link>
            );
          })}

          {/* More dropdown */}
          <div className="relative">
            <button
              onClick={() => {
                setMoreOpen(!moreOpen);
                setLangOpen(false);
                setUserOpen(false);
              }}
              className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-medium text-zinc-300 hover:bg-white/5 hover:text-white cursor-pointer"
            >
              <MoreHorizontal className="h-4 w-4 shrink-0" />
              {t.nav.more}
              <ChevronDown className={`h-3.5 w-3.5 shrink-0 transition-transform ${moreOpen ? "rotate-180" : ""}`} />
            </button>
            <AnimatePresence>
              {moreOpen && (
                <motion.div
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 6 }}
                  transition={{ duration: 0.15 }}
                  className="absolute right-0 mt-2 w-48 overflow-hidden rounded-xl border border-white/10 bg-[#18181B] p-1.5 shadow-2xl"
                >
                  <Link
                    href="/faq"
                    onClick={() => setMoreOpen(false)}
                    className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-zinc-200 hover:bg-white/5 hover:text-[#FFB800]"
                  >
                    <HelpCircle className="h-4 w-4 text-zinc-400" />
                    {t.nav.faq}
                  </Link>
                  <Link
                    href="/#how-to-play"
                    onClick={() => setMoreOpen(false)}
                    className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-zinc-200 hover:bg-white/5 hover:text-[#FFB800]"
                  >
                    <BookOpen className="h-4 w-4 text-zinc-400" />
                    {t.nav.howToPlay}
                  </Link>
                  <button
                    onClick={() => {
                      setMoreOpen(false);
                      pushToast("HiveModdedMC-Launcher.exe (v2.4.1)", "info");
                    }}
                    className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-zinc-200 hover:bg-white/5 hover:text-[#FFB800] cursor-pointer"
                  >
                    <Download className="h-4 w-4 text-zinc-400" />
                    {t.nav.downloadLauncher}
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </nav>

        {/* Right: Discord icon + Language dropdown + Unified Account button */}
        <div className="flex items-center gap-2 shrink-0">
          <a
            href={SITE_CONFIG.discordUrl}
            target="_blank"
            rel="noopener noreferrer"
            title={t.nav.discord}
            aria-label={t.nav.discord}
            className="hidden lg:flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-[#18181B] text-[#8B9DFF] hover:border-[#5865F2]/60 hover:bg-[#5865F2]/15 transition-colors"
          >
            <DiscordIcon className="h-4 w-4" />
          </a>

          {/* Bug Report Button (desktop) */}
          <button
            onClick={() => setBugOpen(true)}
            title={locale === "ka" ? "ბაგის რეპორტი" : locale === "ru" ? "Сообщить об ошибке" : "Report a Bug"}
            aria-label="Report a Bug"
            className="hidden lg:flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-[#18181B] text-zinc-300 hover:border-[#FFB800]/60 hover:text-[#FFB800] transition-colors cursor-pointer"
          >
            <Bug className="h-4 w-4" />
          </button>

          {/* Realtime Notifications Bell (desktop, authenticated) */}
          <div className="hidden lg:block">
            <NotificationBell />
          </div>

          {/* Language Dropdown */}
          <div className="relative hidden lg:block">
            <button
              onClick={() => {
                setLangOpen(!langOpen);
                setMoreOpen(false);
                setUserOpen(false);
              }}
              aria-label="Language"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/10 bg-[#18181B] px-2.5 text-xs font-bold text-zinc-200 hover:border-[#FFB800]/50 cursor-pointer whitespace-nowrap"
            >
              <Globe className="h-3.5 w-3.5 text-[#FFB800]" />
              <span className="uppercase">{locale}</span>
              <ChevronDown className={`h-3.5 w-3.5 text-zinc-400 transition-transform ${langOpen ? "rotate-180" : ""}`} />
            </button>
            <AnimatePresence>
              {langOpen && (
                <motion.div
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 6 }}
                  transition={{ duration: 0.15 }}
                  className="absolute right-0 mt-2 w-44 overflow-hidden rounded-xl border border-white/10 bg-[#18181B] p-1.5 shadow-2xl"
                >
                  {LANGUAGES.map((l) => {
                    const active = locale === l.code;
                    return (
                      <button
                        key={l.code}
                        onClick={() => {
                          setLocale(l.code);
                          setLangOpen(false);
                        }}
                        className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-xs font-semibold cursor-pointer ${
                          active ? "bg-[#FFB800]/15 text-[#FFB800]" : "text-zinc-200 hover:bg-white/5"
                        }`}
                      >
                        <span className="flex items-center gap-2">
                          <span>{l.flag}</span>
                          <span>{l.name}</span>
                        </span>
                        {active && <Check className="h-3.5 w-3.5" />}
                      </button>
                    );
                  })}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Unified Account Button / User Dropdown */}
          {authLoading && !user ? (
            <div className="hidden lg:block h-9 w-28 animate-pulse rounded-lg bg-white/10" />
          ) : user ? (
            <div className="relative hidden lg:block">
              <button
                onClick={() => {
                  setUserOpen(!userOpen);
                  setLangOpen(false);
                  setMoreOpen(false);
                }}
                className="inline-flex h-9 items-center gap-2 rounded-lg border border-[#FFB800]/40 bg-[#18181B] pl-1.5 pr-2.5 text-sm font-semibold text-white hover:border-[#FFB800] cursor-pointer whitespace-nowrap"
              >
                <MinecraftAvatar
                  skinUrl={activeSkinUrl}
                  size={26}
                  alt={user.username}
                  className="h-6 w-6 rounded-md"
                />
                <span className="max-w-[110px] truncate">{user.username}</span>
                <ChevronDown className={`h-3.5 w-3.5 text-zinc-400 transition-transform ${userOpen ? "rotate-180" : ""}`} />
              </button>
              <AnimatePresence>
                {userOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 6 }}
                    transition={{ duration: 0.15 }}
                    className="absolute right-0 mt-2 w-56 overflow-hidden rounded-xl border border-white/10 bg-[#18181B] p-1.5 shadow-2xl"
                  >
                    <div className="flex items-center justify-between rounded-lg bg-[#0D0D0F] px-3 py-2 mb-1">
                      <span className="text-xs text-zinc-400">{t.nav.balance}</span>
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#FFB800]">
                        <Image src="/images/hive-coin.jpg" alt="HC" width={16} height={16} className="h-4 w-4 rounded-full" />
                        {user.hiveCoins.toLocaleString()} HC
                      </span>
                    </div>
                    <Link
                      href="/dashboard"
                      onClick={() => setUserOpen(false)}
                      className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-zinc-200 hover:bg-white/5"
                    >
                      <User className="h-4 w-4 text-zinc-400" />
                      {t.nav.myProfile}
                    </Link>
                    {user.role && user.role !== "player" && (
                      <Link
                        href="/admin"
                        onClick={() => setUserOpen(false)}
                        className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-semibold text-[#FFB800] hover:bg-[#FFB800]/10"
                      >
                        <ShieldAlert className="h-4 w-4 text-[#FFB800]" />
                        {t.admin?.title || "Admin Dashboard"}
                      </Link>
                    )}
                    <Link
                      href="/store"
                      onClick={() => setUserOpen(false)}
                      className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-zinc-200 hover:bg-white/5"
                    >
                      <ShoppingBag className="h-4 w-4 text-zinc-400" />
                      {t.nav.store}
                    </Link>
                    <Link
                      href="/dashboard#settings"
                      onClick={() => setUserOpen(false)}
                      className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-zinc-200 hover:bg-white/5"
                    >
                      <Settings className="h-4 w-4 text-zinc-400" />
                      {t.nav.settings}
                    </Link>
                    <button
                      onClick={() => {
                        setUserOpen(false);
                        logoutMock();
                      }}
                      className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-red-400 hover:bg-red-500/10 cursor-pointer"
                    >
                      <LogOut className="h-4 w-4" />
                      {t.nav.logout}
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          ) : (
            <button
              onClick={() => setAuthModal("login")}
              className="hidden lg:inline-flex h-9 items-center gap-2 rounded-lg bg-gradient-to-r from-[#FFB800] to-[#FF8A00] px-4 text-sm font-bold text-black shadow-lg shadow-[#FFB800]/20 hover:brightness-110 cursor-pointer whitespace-nowrap"
            >
              <User className="h-4 w-4" />
              {t.nav.account}
            </button>
          )}

          {/* Mobile Menu Button */}
          <button
            onClick={() => setMobileOpen(!mobileOpen)}
            aria-label="Toggle Menu"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-[#18181B] text-white lg:hidden cursor-pointer"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Menu */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden border-t border-white/10 bg-[#0D0D0F] lg:hidden"
          >
            <div className="space-y-1 px-4 py-4">
              {primaryLinks.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className="flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium text-zinc-200 hover:bg-white/5"
                  >
                    <Icon className="h-4 w-4 shrink-0 text-[#FFB800]" />
                    {item.label}
                  </Link>
                );
              })}
              <Link href="/faq" onClick={() => setMobileOpen(false)} className="flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium text-zinc-200 hover:bg-white/5">
                <HelpCircle className="h-4 w-4 shrink-0 text-[#FFB800]" />
                {t.nav.faq}
              </Link>
              <a
                href={SITE_CONFIG.discordUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium text-[#8B9DFF]"
              >
                <DiscordIcon className="h-4 w-4" />
                {t.nav.discord}
              </a>

              <div className="flex gap-2 pt-3 border-t border-white/10">
                {LANGUAGES.map((l) => (
                  <button
                    key={l.code}
                    onClick={() => setLocale(l.code)}
                    className={`flex-1 rounded-lg py-2 text-xs font-bold ${
                      locale === l.code ? "bg-[#FFB800] text-black" : "bg-[#18181B] text-zinc-300"
                    }`}
                  >
                    {l.flag} {l.code.toUpperCase()}
                  </button>
                ))}
              </div>

              <div className="pt-2">
                {user ? (
                  <Link
                    href="/dashboard"
                    onClick={() => setMobileOpen(false)}
                    className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#FFB800] py-2.5 text-sm font-bold text-black"
                  >
                    <User className="h-4 w-4" />
                    {user.username} ({user.hiveCoins.toLocaleString()} HC)
                  </Link>
                ) : (
                  <button
                    onClick={() => {
                      setMobileOpen(false);
                      setAuthModal("login");
                    }}
                    className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#FFB800] py-2.5 text-sm font-bold text-black"
                  >
                    <User className="h-4 w-4" />
                    {t.nav.account}
                  </button>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
    <BugReportModal open={bugOpen} onClose={() => setBugOpen(false)} />
  );
}
