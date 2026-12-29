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
      {/* Red pixel cone */}
      <rect x="6" y="14" width="18" height="4" fill="#DC2626" />
      <rect x="8" y="10" width="14" height="4" fill="#EF4444" />
      <rect x="12" y="6" width="10" height="4" fill="#DC2626" />
      <rect x="18" y="4" width="6" height="4" fill="#EF4444" />
      <rect x="22" y="6" width="4" height="4" fill="#B91C1C" />
      {/* White fur brim */}
      <rect x="4" y="18" width="22" height="4" fill="#F8FAFC" />
      <rect x="4" y="20" width="22" height="2" fill="#CBD5E1" />
      {/* White pom-pom */}
      <rect x="25" y="9" width="5" height="5" fill="#F8FAFC" />
      <rect x="26" y="13" width="3" height="1" fill="#CBD5E1" />
    </svg>
  );
}

/** Subtle Minecraft-style pixel pine tree & wrapped present accents along the bottom edge */
export default function ChristmasDecorations() {
  const { christmasEnabled } = useChristmas();
  if (!christmasEnabled) return null;

  return (
    <>
      {/* Bottom-left subtle Minecraft pine tree + gift box (desktop only) */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed bottom-0 left-3 z-20 hidden xl:flex items-end gap-1 opacity-85"
      >
        {/* Pixel Pine Tree */}
        <svg viewBox="0 0 24 30" className="h-14 w-11 drop-shadow-[0_4px_10px_rgba(0,0,0,0.45)]" shapeRendering="crispEdges">
          <rect x="11" y="1" width="2" height="2" fill="#FFB800" />
          <rect x="10" y="3" width="4" height="3" fill="#16A34A" />
          <rect x="8" y="6" width="8" height="3" fill="#15803D" />
          <rect x="8" y="6" width="4" height="1" fill="#E2E8F0" />
          <rect x="6" y="9" width="12" height="4" fill="#16A34A" />
          <rect x="13" y="10" width="2" height="2" fill="#EF4444" />
          <rect x="4" y="13" width="16" height="4" fill="#15803D" />
          <rect x="5" y="13" width="6" height="1" fill="#F1F5F9" />
          <rect x="8" y="14" width="2" height="2" fill="#FFB800" />
          <rect x="2" y="17" width="20" height="5" fill="#16A34A" />
          <rect x="14" y="17" width="6" height="1" fill="#E2E8F0" />
          <rect x="5" y="19" width="2" height="2" fill="#38BDF8" />
          <rect x="15" y="19" width="2" height="2" fill="#EF4444" />
          <rect x="10" y="22" width="4" height="6" fill="#78350F" />
          <rect x="0" y="27" width="24" height="3" fill="#F1F5F9" />
        </svg>

        {/* Pixel Gift Box */}
        <svg viewBox="0 0 14 14" className="h-7 w-7 mb-[2px] drop-shadow-[0_4px_8px_rgba(0,0,0,0.4)]" shapeRendering="crispEdges">
          <rect x="4" y="1" width="2" height="2" fill="#FFB800" />
          <rect x="8" y="1" width="2" height="2" fill="#FFB800" />
          <rect x="6" y="2" width="2" height="1" fill="#F59E0B" />
          <rect x="1" y="3" width="12" height="3" fill="#DC2626" />
          <rect x="2" y="6" width="10" height="7" fill="#B91C1C" />
          <rect x="6" y="3" width="2" height="10" fill="#FFB800" />
          <rect x="1" y="7" width="12" height="2" fill="#FFB800" />
        </svg>
      </div>
    </>
  );
}
