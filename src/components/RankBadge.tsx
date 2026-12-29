import React from "react";

export default function RankBadge({ color, name }: { color: string; name: string }) {
  return (
    <div className="flex items-center gap-2.5">
      <svg width="34" height="34" viewBox="0 0 36 36" fill="none" aria-hidden="true">
        <polygon
          points="18,2 32,10 32,26 18,34 4,26 4,10"
          fill={`${color}22`}
          stroke={color}
          strokeWidth="2.2"
        />
        <polygon points="18,9 25,13 25,23 18,27 11,23 11,13" fill={color} opacity="0.88" />
        <rect x="15" y="15" width="6" height="6" fill="#0D0D0F" opacity="0.45" />
      </svg>
      <span
        className="font-mono text-sm font-bold tracking-wider uppercase"
        style={{ color, fontFamily: "var(--font-press-start), monospace" }}
      >
        {name}
      </span>
    </div>
  );
}
