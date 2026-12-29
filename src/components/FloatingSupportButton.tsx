"use client";

import React, { useEffect, useRef, useState } from "react";
import { LifeBuoy, Bug, MessageSquare, X } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { useApp } from "@/context/AppContext";
import { SITE_CONFIG } from "@/data/mockData";
import BugReportModal from "@/components/BugReportModal";

export default function FloatingSupportButton() {
  const { locale } = useApp();
  const [menuOpen, setMenuOpen] = useState(false);
  const [bugOpen, setBugOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onEsc);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onEsc);
    };
  }, []);

  const labels = {
    support: locale === "ka" ? "მხარდაჭერა" : locale === "ru" ? "Поддержка" : "Support",
    contact: locale === "ka" ? "მხარდაჭერასთან დაკავშირება" : locale === "ru" ? "Связаться с поддержкой" : "Contact Support",
    contactSub: locale === "ka" ? "Discord სერვერი" : locale === "ru" ? "Discord сервер" : "Open Discord ticket",
    bug: locale === "ka" ? "ბაგის რეპორტი" : locale === "ru" ? "Сообщить об ошибке" : "Report a Bug",
    bugSub: locale === "ka" ? "ხარვეზის გაგზავნა" : locale === "ru" ? "Отправить отчёт" : "Submit bug details",
  };

  return (
    <>
      <div
        ref={wrapRef}
        className="fixed bottom-4 right-4 z-40 sm:bottom-6 sm:right-6 flex flex-col items-end gap-2"
      >
        <AnimatePresence>
          {menuOpen && (
            <motion.div
              initial={{ opacity: 0, y: 10, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.96 }}
              transition={{ duration: 0.16 }}
              role="menu"
              aria-label={labels.support}
              className="w-64 max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-white/10 bg-[#18181B]/95 p-2 shadow-2xl backdrop-blur-md"
            >
              <a
                href={SITE_CONFIG.discordUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setMenuOpen(false)}
                role="menuitem"
                className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-white/5"
              >
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#5865F2]/20 text-[#8B9DFF]">
                  <MessageSquare className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-white">{labels.contact}</p>
                  <p className="text-[11px] text-zinc-400">{labels.contactSub}</p>
                </div>
              </a>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  setBugOpen(true);
                }}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-white/5 cursor-pointer"
              >
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#FFB800]/15 text-[#FFB800]">
                  <Bug className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-white">{labels.bug}</p>
                  <p className="text-[11px] text-zinc-400">{labels.bugSub}</p>
                </div>
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        <button
          type="button"
          onClick={() => setMenuOpen((o) => !o)}
          aria-expanded={menuOpen}
          aria-label={labels.support}
          className="inline-flex h-12 w-12 sm:h-13 sm:w-auto sm:px-4 items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#FFB800] to-[#FF8A00] text-black font-bold shadow-lg shadow-[#FFB800]/25 hover:brightness-110 active:scale-95 transition cursor-pointer"
        >
          {menuOpen ? <X className="h-5 w-5" /> : <LifeBuoy className="h-5 w-5" />}
          <span className="hidden sm:inline text-sm">{labels.support}</span>
        </button>
      </div>

      <BugReportModal open={bugOpen} onClose={() => setBugOpen(false)} />
    </>
  );
}
