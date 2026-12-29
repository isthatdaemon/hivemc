"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";
import { useApp } from "@/context/AppContext";
import { SITE_CONFIG } from "@/data/mockData";
import type { Locale } from "@/types";

export default function Footer() {
  const { t, locale, setLocale } = useApp();

  return (
    <footer className="border-t border-white/10 bg-[#0A0A0C] text-zinc-400">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-4">
          <div className="space-y-4">
            <Link href="/" className="flex items-center gap-3">
              <Image
                src="/images/logo.png"
                alt="Hive Modded MC"
                width={42}
                height={42}
                className="h-10 w-10 rounded-lg"
              />
              <span className="text-lg font-bold text-white">
                Hive <span className="text-[#FFB800]">Modded MC</span>
              </span>
            </Link>
            <p className="text-sm leading-relaxed">{t.footer.desc}</p>
            <div className="flex gap-1.5">
              {(["ka", "en", "ru"] as Locale[]).map((loc) => (
                <button
                  key={loc}
                  onClick={() => setLocale(loc)}
                  className={`rounded px-2.5 py-1 text-xs font-bold uppercase cursor-pointer ${
                    locale === loc
                      ? "bg-[#FFB800] text-black"
                      : "bg-[#18181B] text-zinc-400 hover:text-white"
                  }`}
                >
                  {loc}
                </button>
              ))}
            </div>
          </div>

          <div>
            <h4 className="mb-4 text-sm font-semibold text-white">{t.footer.quickLinks}</h4>
            <ul className="space-y-2 text-sm">
              <li><Link href="/servers" className="hover:text-[#FFB800]">{t.nav.servers}</Link></li>
              <li><Link href="/store" className="hover:text-[#FFB800]">{t.nav.store}</Link></li>
              <li><Link href="/news" className="hover:text-[#FFB800]">{t.nav.news}</Link></li>
              <li><Link href="/rules" className="hover:text-[#FFB800]">{t.nav.rules}</Link></li>
              <li><Link href="/faq" className="hover:text-[#FFB800]">{t.nav.faq}</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="mb-4 text-sm font-semibold text-white">{t.footer.legal}</h4>
            <ul className="space-y-2 text-sm">
              <li><Link href="/rules" className="hover:text-[#FFB800]">{t.footer.tos}</Link></li>
              <li><Link href="/rules" className="hover:text-[#FFB800]">{t.footer.privacy}</Link></li>
              <li><Link href="/rules" className="hover:text-[#FFB800]">{t.footer.refund}</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="mb-4 text-sm font-semibold text-white">{t.footer.contact}</h4>
            <ul className="space-y-2 text-sm">
              <li>{SITE_CONFIG.email}</li>
              <li>
                <a
                  href={SITE_CONFIG.discordUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#8B9DFF] hover:underline"
                >
                  Discord Community
                </a>
              </li>
              <li className="font-mono text-xs text-[#FFB800]">{SITE_CONFIG.serverIp}</li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-3 border-t border-white/10 pt-6 text-xs sm:flex-row">
          <p>{t.footer.copyright}</p>
          <p className="text-zinc-500">{t.footer.disclaimer}</p>
        </div>
      </div>
    </footer>
  );
}
