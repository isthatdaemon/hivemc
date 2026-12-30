"use client";

import React, { useEffect, useState } from "react";
import { X, LifeBuoy, Bug, Megaphone, ExternalLink } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { useApp } from "@/context/AppContext";
import { SITE_CONFIG } from "@/data/mockData";

function DiscordLogo({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994.021-.041.001-.09-.041-.106a13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.028zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z" />
    </svg>
  );
}

const COPY = {
  ka: {
    aria: "Discord საზოგადოება",
    title: "Hive Modded MC — Discord",
    desc: "შემოუერთდით ჩვენს ოფიციალურ Discord სერვერს, რათა იყოთ მუდმივად საქმის კურსში და მიიღოთ სწრაფი დახმარება.",
    items: [
      { icon: LifeBuoy, title: "მხარდაჭერა", text: "გახსენით ბილეთი ანგარიშის, გადახდების ან სერვერის საკითხებზე." },
      { icon: Bug, title: "ბაგის რეპორტები", text: "შეატყობინეთ ადმინისტრაციას ნებისმიერი ტექნიკური ხარვეზის შესახებ." },
      { icon: Megaphone, title: "სიახლეები და ივენთები", text: "პირველებმა გაიგეთ განახლებების, მოდპაკებისა და კონკურსების შესახებ." },
    ],
    cta: "Discord-ში შესვლა",
    close: "დახურვა",
  },
  en: {
    aria: "Discord Community",
    title: "Hive Modded MC — Discord",
    desc: "Join our official Discord community for live updates, direct player support, and community events.",
    items: [
      { icon: LifeBuoy, title: "Support Tickets", text: "Get direct help with accounts, store orders, or server connection issues." },
      { icon: Bug, title: "Bug Reports", text: "Report gameplay, launcher, or website bugs directly to our staff team." },
      { icon: Megaphone, title: "Announcements", text: "Stay up to date with modpack updates, changelogs, and community events." },
    ],
    cta: "Join Discord",
    close: "Close",
  },
  ru: {
    aria: "Сообщество Discord",
    title: "Hive Modded MC — Discord",
    desc: "Присоединяйтесь к нашему официальному Discord-серверу для быстрой поддержки и свежих новостей.",
    items: [
      { icon: LifeBuoy, title: "Поддержка", text: "Откройте тикет по вопросам аккаунта, покупок или подключения." },
      { icon: Bug, title: "Отчёты об ошибках", text: "Сообщайте команде о любых багах игры, лаунчера или сайта." },
      { icon: Megaphone, title: "Новости и ивенты", text: "Узнавайте первыми об обновлениях модпака, патчах и событиях." },
    ],
    cta: "Войти в Discord",
    close: "Закрыть",
  },
};

export default function FloatingSupportButton() {
  const { locale, discordUrl } = useApp();
  const [open, setOpen] = useState(false);
  const c = COPY[locale] || COPY.ka;

  useEffect(() => {
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onEsc);
    return () => document.removeEventListener("keydown", onEsc);
  }, []);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={c.aria}
        title={c.aria}
        className="fixed bottom-4 right-4 z-40 sm:bottom-6 sm:right-6 inline-flex h-13 w-13 items-center justify-center rounded-full bg-[#5865F2] text-white shadow-xl shadow-[#5865F2]/35 ring-2 ring-white/10 hover:brightness-110 active:scale-95 transition cursor-pointer"
      >
        <DiscordLogo className="h-6 w-6" />
      </button>

      <AnimatePresence>
        {open && (
          <div
            onClick={() => setOpen(false)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          >
            <motion.div
              onClick={(e) => e.stopPropagation()}
              initial={{ opacity: 0, scale: 0.94, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 12 }}
              transition={{ duration: 0.18 }}
              role="dialog"
              aria-modal="true"
              aria-labelledby="discord-modal-title"
              className="w-full max-w-md overflow-hidden rounded-2xl border border-white/10 bg-[#18181B] shadow-2xl"
            >
              {/* Branded Header */}
              <div className="relative bg-gradient-to-br from-[#5865F2] to-[#3B44B8] px-6 py-6 text-white">
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label={c.close}
                  className="absolute right-4 top-4 rounded-lg bg-black/20 p-1.5 text-white/90 hover:bg-black/35 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/15 backdrop-blur-sm mb-3">
                  <DiscordLogo className="h-7 w-7 text-white" />
                </div>
                <h2 id="discord-modal-title" className="text-xl font-extrabold">{c.title}</h2>
                <p className="mt-1.5 text-xs leading-relaxed text-white/85">{c.desc}</p>
              </div>

              {/* Community Perks */}
              <div className="space-y-2.5 p-5">
                {c.items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.title}
                      className="flex items-start gap-3 rounded-xl border border-white/5 bg-[#0D0D0F] p-3"
                    >
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#FFB800]/15 text-[#FFB800]">
                        <Icon className="h-4 w-4" />
                      </div>
                      <div>
                        <h3 className="text-xs font-bold text-white">{item.title}</h3>
                        <p className="mt-0.5 text-[11px] leading-relaxed text-zinc-400">{item.text}</p>
                      </div>
                    </div>
                  );
                })}

                <div className="pt-2 flex gap-2">
                  <a
                    href={discordUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#5865F2] py-3 text-sm font-bold text-white hover:brightness-110 transition"
                  >
                    <DiscordLogo className="h-4 w-4" />
                    {c.cta}
                    <ExternalLink className="h-3.5 w-3.5 opacity-80" />
                  </a>
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    className="rounded-xl border border-white/10 bg-[#0D0D0F] px-4 py-3 text-sm font-semibold text-zinc-300 hover:text-white cursor-pointer"
                  >
                    {c.close}
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
