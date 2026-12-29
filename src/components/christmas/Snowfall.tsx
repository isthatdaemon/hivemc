"use client";

import React from "react";
import { useChristmas } from "@/context/ChristmasContext";

interface Flake {
  left: number;
  size: number;
  duration: number;
  delay: number;
  opacity: number;
  drift: number;
  square: boolean;
}

// Deterministic flake layout to avoid hydration mismatch & keep performance smooth
const FLAKES: Flake[] = Array.from({ length: 42 }, (_, i) => {
  const seed = (i * 37 + 13) % 100;
  return {
    left: (i * 2.4 + (seed % 7)) % 100,
    size: i % 5 === 0 ? 6 : i % 3 === 0 ? 4 : 3,
    duration: 9 + (i % 8) * 1.9,
    delay: -((i * 1.37) % 14),
    opacity: i % 4 === 0 ? 0.78 : i % 2 === 0 ? 0.52 : 0.34,
    drift: (i % 2 === 0 ? 1 : -1) * (16 + (seed % 26)),
    square: i % 3 === 0, // Subtle Minecraft-style pixel snow flecks
  };
});

export default function Snowfall() {
  const { christmasEnabled } = useChristmas();
  if (!christmasEnabled) return null;

  return (
    <div
      aria-hidden="true"
      className="christmas-snow-layer pointer-events-none fixed inset-0 z-30 overflow-hidden"
    >
      {FLAKES.map((f, idx) => (
        <span
          key={idx}
          className={`christmas-snowflake ${f.square ? "christmas-snowflake-pixel" : ""}`}
          style={
            {
              left: `${f.left}%`,
              width: `${f.size}px`,
              height: `${f.size}px`,
              opacity: f.opacity,
              animationDuration: `${f.duration}s`,
              animationDelay: `${f.delay}s`,
              "--snow-drift": `${f.drift}px`,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
}
