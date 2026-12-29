"use client";

import React from "react";
import { useChristmas } from "@/context/ChristmasContext";

/** Subtle Minecraft-style pixel Santa hat perched on the navbar logo */
export function FestiveSantaHat({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 24"
      className={className}
      aria-hidden="true"
      shapeRendering="crispEdges"
    >
      <rect x="6" y="14" width="18" height="4" fill="#DC2626" />
      <rect x="8" y="10" width="14" height="4" fill="#EF4444" />
      <rect x="12" y="6" width="10" height="4" fill="#DC2626" />
      <rect x="18" y="4" width="6" height="4" fill="#EF4444" />
      <rect x="22" y="6" width="4" height="4" fill="#B91C1C" />
      <rect x="4" y="18" width="22" height="4" fill="#F8FAFC" />
      <rect x="4" y="20" width="22" height="2" fill="#CBD5E1" />
      <rect x="25" y="9" width="5" height="5" fill="#F8FAFC" />
      <rect x="26" y="13" width="3" height="1" fill="#CBD5E1" />
    </svg>
  );
}

/** Custom Hive Modded MC festive snowy garland with honeycomb baubles & bee charm */
export function FestiveGarland({ className = "" }: { className?: string }) {
  const { christmasEnabled } = useChristmas();
  if (!christmasEnabled) return null;
  return (
    <img
      src="/images/christmas/garland.png"
      alt=""
      aria-hidden="true"
      draggable={false}
      className={`pointer-events-none select-none object-contain drop-shadow-[0_10px_22px_rgba(0,0,0,0.55)] ${className}`}
    />
  );
}

/** Custom Hive Modded MC festive evergreen wreath with honeycomb crest */
export function FestiveWreath({ className = "" }: { className?: string }) {
  const { christmasEnabled } = useChristmas();
  if (!christmasEnabled) return null;
  return (
    <img
      src="/images/christmas/wreath.png"
      alt=""
      aria-hidden="true"
      draggable={false}
      className={`pointer-events-none select-none object-contain drop-shadow-[0_10px_26px_rgba(0,0,0,0.5)] ${className}`}
    />
  );
}

/** Custom Hive Modded MC stacked snow-capped gift boxes with holly berries */
export function FestiveGifts({ className = "" }: { className?: string }) {
  const { christmasEnabled } = useChristmas();
  if (!christmasEnabled) return null;
  return (
    <img
      src="/images/christmas/gifts.png"
      alt=""
      aria-hidden="true"
      draggable={false}
      className={`pointer-events-none select-none object-contain drop-shadow-[0_10px_22px_rgba(0,0,0,0.55)] ${className}`}
    />
  );
}

/** Subtle bottom-left stacked Minecraft/Hive gifts accent across the website (desktop only) */
export default function ChristmasDecorations() {
  const { christmasEnabled } = useChristmas();
  if (!christmasEnabled) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed bottom-1 left-2 z-20 hidden xl:block"
    >
      <FestiveGifts className="h-24 w-auto opacity-95" />
    </div>
  );
}
