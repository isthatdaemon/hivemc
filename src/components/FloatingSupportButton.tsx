"use client";

import React from "react";
import { Bug } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { SITE_CONFIG } from "@/data/mockData";

/**
 * Floating bug icon in the bottom-right corner that redirects players
 * directly to the official Hive Modded MC Discord support channel.
 */
export default function FloatingSupportButton() {
  const { locale } = useApp();
  const label =
    locale === "ka"
      ? "Discord მხარდაჭერა / ბაგის რეპორტი"
      : locale === "ru"
      ? "Поддержка Discord / Сообщить об ошибке"
      : "Discord Support / Report a Bug";

  return (
    <a
      href={SITE_CONFIG.discordUrl}
      target="_blank"
      rel="noopener noreferrer"
      title={label}
      aria-label={label}
      className="fixed bottom-4 right-4 z-40 sm:bottom-6 sm:right-6 inline-flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-r from-[#FFB800] to-[#FF8A00] text-black shadow-lg shadow-[#FFB800]/25 hover:brightness-110 active:scale-95 transition"
    >
      <Bug className="h-5 w-5" />
    </a>
  );
}
