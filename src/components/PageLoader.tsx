"use client";

import React, { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import Image from "next/image";
import { useApp } from "@/context/AppContext";

const LOADING_LABELS = {
  ka: "იტვირთება...",
  en: "Loading...",
  ru: "Загрузка...",
} as const;

export function BrandLoader({ label }: { label?: string }) {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-5 px-4 py-20">
      <div className="relative flex h-24 w-24 items-center justify-center">
        <div className="absolute inset-0 rounded-full border-2 border-[#FFB800]/20" />
        <div className="absolute inset-0 animate-spin rounded-full border-2 border-transparent border-t-[#FFB800] border-r-[#FF8A00]" />
        <Image
          src="/images/icon.png"
          alt="Hive Modded MC"
          width={56}
          height={56}
          className="h-14 w-14 object-contain animate-pulse drop-shadow-[0_0_16px_rgba(255,184,0,0.45)]"
          priority
        />
      </div>
      <div className="flex flex-col items-center gap-2">
        <span className="font-mono text-xs font-bold uppercase tracking-[0.25em] text-[#FFB800]">
          {label || "Loading..."}
        </span>
        <div className="h-1 w-36 overflow-hidden rounded-full bg-white/10">
          <div className="h-full w-1/2 animate-pulse rounded-full bg-gradient-to-r from-[#FFB800] to-[#FF8A00]" />
        </div>
      </div>
    </div>
  );
}

export default function PageLoader({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { locale } = useApp();
  const [isLoading, setIsLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const isFirstRender = useRef(true);

  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }

    setIsLoading(true);
    setProgress(25);

    const t1 = setTimeout(() => setProgress(75), 140);
    const t2 = setTimeout(() => {
      setProgress(100);
      setIsLoading(false);
    }, 420);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [pathname]);

  const label = LOADING_LABELS[locale] || LOADING_LABELS.en;

  return (
    <>
      {isLoading && (
        <div
          aria-hidden="true"
          className="fixed left-0 right-0 top-0 z-[100] h-[3px] bg-transparent pointer-events-none"
        >
          <div
            className="h-full bg-gradient-to-r from-[#FFB800] via-[#FFD24D] to-[#FF8A00] shadow-[0_0_12px_rgba(255,184,0,0.8)] transition-all duration-200 ease-out"
            style={{ width: `${progress}%` }}
          />
        </div>
      )}
      {isLoading ? <BrandLoader label={label} /> : children}
    </>
  );
}
