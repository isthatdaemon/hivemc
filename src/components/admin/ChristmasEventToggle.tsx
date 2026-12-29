"use client";

import React, { useState } from "react";
import { Snowflake, Loader2 } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { useChristmas } from "@/context/ChristmasContext";
import { setChristmasEventAction } from "@/actions/siteSettings";

export default function ChristmasEventToggle() {
  const { locale, pushToast } = useApp();
  const { christmasEnabled, setChristmasEnabled } = useChristmas();
  const [saving, setSaving] = useState(false);

  const label =
    locale === "ka"
      ? "საშობაო ივენთი"
      : locale === "ru"
        ? "Новогодний режим"
        : "Christmas Event";

  const onText = locale === "ka" ? "ჩართულია" : locale === "ru" ? "Вкл" : "ON";
  const offText = locale === "ka" ? "გამორთულია" : locale === "ru" ? "Выкл" : "OFF";

  const handleToggle = async () => {
    if (saving) return;
    const next = !christmasEnabled;
    setSaving(true);
    try {
      const res = await setChristmasEventAction(next);
      if (!res.ok) {
        pushToast(res.error || "Failed to update Christmas Event setting.", "error");
        return;
      }
      setChristmasEnabled(next);
      pushToast(
        next
          ? locale === "ka"
            ? "საშობაო ივენთი ჩაირთო!"
            : locale === "ru"
              ? "Новогодние украшения включены!"
              : "Christmas Event enabled across the website!"
          : locale === "ka"
            ? "საშობაო ივენთი გამოირთო."
            : locale === "ru"
              ? "Новогодние украшения выключены."
              : "Christmas Event disabled. Original theme restored.",
        "success"
      );
    } catch (err) {
      pushToast(
        err instanceof Error ? err.message : "Failed to save Christmas Event toggle.",
        "error"
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <button
      type="button"
      onClick={() => void handleToggle()}
      disabled={saving}
      aria-pressed={christmasEnabled}
      className={`inline-flex items-center gap-2.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-all cursor-pointer disabled:opacity-60 ${
        christmasEnabled
          ? "border-[#38BDF8]/50 bg-[#38BDF8]/15 text-[#BAE6FD] shadow-[0_0_16px_rgba(56,189,248,0.22)]"
          : "border-white/10 bg-[#18181B] text-zinc-200 hover:border-[#FFB800]/50"
      }`}
    >
      {saving ? (
        <Loader2 className="h-3.5 w-3.5 animate-spin text-[#FFB800]" />
      ) : (
        <Snowflake
          className={`h-3.5 w-3.5 ${christmasEnabled ? "text-[#38BDF8] animate-spin" : "text-zinc-400"}`}
          style={christmasEnabled ? { animationDuration: "6s" } : undefined}
        />
      )}
      <span>{label}</span>
      <span
        className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
          christmasEnabled ? "bg-[#22C55E]" : "bg-zinc-700"
        }`}
      >
        <span
          className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform ${
            christmasEnabled ? "translate-x-[18px]" : "translate-x-[3px]"
          }`}
        />
      </span>
      <span className={`text-[10px] font-bold uppercase ${christmasEnabled ? "text-[#22C55E]" : "text-zinc-500"}`}>
        {christmasEnabled ? onText : offText}
      </span>
    </button>
  );
}
