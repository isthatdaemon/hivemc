"use client";

import React from "react";
import { useChristmas } from "@/context/ChristmasContext";

const BULB_COLORS = [
  { color: "#EF4444", glow: "rgba(239, 68, 68, 0.7)" },   // festive red
  { color: "#22C55E", glow: "rgba(34, 197, 94, 0.7)" },   // emerald pine
  { color: "#FFB800", glow: "rgba(255, 184, 0, 0.75)" },  // Hive honey gold
  { color: "#38BDF8", glow: "rgba(56, 189, 248, 0.7)" },  // icy blue
];

const BULB_COUNT = 26;

export default function ChristmasLights() {
  const { christmasEnabled } = useChristmas();
  if (!christmasEnabled) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute left-0 right-0 -bottom-[14px] z-30 flex items-start justify-around overflow-hidden px-1 h-4"
    >
      {/* Subtle dark wire */}
      <div className="absolute left-0 right-0 top-[2px] h-[2px] bg-[#27272A]" />

      {Array.from({ length: BULB_COUNT }, (_, i) => {
        const b = BULB_COLORS[i % BULB_COLORS.length];
        const delay = (i % 4) * 0.45;
        return (
          <div key={i} className="relative flex flex-col items-center shrink-0">
            {/* Pixel-style bulb cap */}
            <span className="h-[3px] w-[4px] bg-[#3F3F46]" />
            {/* Twinkling bulb */}
            <span
              className="christmas-bulb h-[7px] w-[6px] rounded-[2px]"
              style={
                {
                  backgroundColor: b.color,
                  boxShadow: `0 0 8px 1px ${b.glow}`,
                  animationDelay: `${delay}s`,
                } as React.CSSProperties
              }
            />
          </div>
        );
      })}
    </div>
  );
}
