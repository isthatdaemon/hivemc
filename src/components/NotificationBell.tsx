"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Bell,
  ShoppingBag,
  PackageCheck,
  Coins,
  Gift,
  Crown,
  ShieldAlert,
  LifeBuoy,
  Bug,
  Lock,
  Megaphone,
  CheckCheck,
} from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { useApp } from "@/context/AppContext";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import {
  getMyNotificationsAction,
  markAllNotificationsReadAction,
  markNotificationReadAction,
  type NotificationCategory,
  type NotificationItem,
} from "@/actions/notifications";

function getCategoryIcon(category: NotificationCategory) {
  switch (category) {
    case "purchase":
      return ShoppingBag;
    case "delivery":
      return PackageCheck;
    case "coins":
      return Coins;
    case "gift":
      return Gift;
    case "rank":
      return Crown;
    case "punishment":
      return ShieldAlert;
    case "support":
      return LifeBuoy;
    case "bug_report":
      return Bug;
    case "security":
      return Lock;
    default:
      return Megaphone;
  }
}

function relativeTime(iso: string, locale: string): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return locale === "ka" ? "ახლახან" : locale === "ru" ? "только что" : "just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h`;
  const diffDay = Math.floor(diffHr / 24);
  return `${diffDay}d`;
}

export default function NotificationBell() {
  const { user, locale } = useApp();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const wrapRef = useRef<HTMLDivElement>(null);

  const loadNotifications = useCallback(async () => {
    if (!user) return;
    const res = await getMyNotificationsAction({ page: 1, pageSize: 8 });
    if (res.ok && res.data) {
      setItems(res.data.items);
      setUnreadCount(res.data.unreadCount);
    }
  }, [user]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  // Supabase Realtime listener for instant unread updates
  useEffect(() => {
    if (!user) return;
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;

    const channel = supabase
      .channel(`notif_bell_${user.id}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "notification_recipients",
          filter: `user_id=eq.${user.id}`,
        },
        () => {
          loadNotifications();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user, loadNotifications]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  if (!user) return null;

  const titleFor = (n: NotificationItem) =>
    locale === "ka" ? n.titleKa : locale === "ru" ? n.titleRu : n.titleEn;
  const msgFor = (n: NotificationItem) =>
    locale === "ka" ? n.messageKa : locale === "ru" ? n.messageRu : n.messageEn;

  const handleOpenItem = async (n: NotificationItem) => {
    if (!n.isRead) {
      await markNotificationReadAction(n.recipientId);
      setItems((prev) =>
        prev.map((x) => (x.recipientId === n.recipientId ? { ...x, isRead: true } : x))
      );
      setUnreadCount((c) => Math.max(0, c - 1));
    }
    setOpen(false);
    router.push(`/dashboard?tab=notifications&id=${n.recipientId}`);
  };

  const handleMarkAll = async () => {
    await markAllNotificationsReadAction();
    setItems((prev) => prev.map((x) => ({ ...x, isRead: true })));
    setUnreadCount(0);
  };

  const labels = {
    title: locale === "ka" ? "შეტყობინებები" : locale === "ru" ? "Уведомления" : "Notifications",
    markAll: locale === "ka" ? "ყველას წაკითხვა" : locale === "ru" ? "Прочитать все" : "Mark all read",
    empty: locale === "ka" ? "შეტყობინებები არ არის" : locale === "ru" ? "Нет уведомлений" : "No notifications yet",
    viewAll: locale === "ka" ? "ყველას ნახვა" : locale === "ru" ? "Посмотреть все" : "View all notifications",
  };

  return (
    <div ref={wrapRef} className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        aria-label={labels.title}
        className="relative flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-[#18181B] text-zinc-200 hover:border-[#FFB800]/60 hover:text-[#FFB800] cursor-pointer transition-colors"
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#FF8A00] px-1 text-[10px] font-bold text-black shadow">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 6 }}
            transition={{ duration: 0.15 }}
            className="absolute right-0 mt-2 w-80 max-w-[92vw] overflow-hidden rounded-xl border border-white/10 bg-[#18181B] shadow-2xl z-50"
          >
            <div className="flex items-center justify-between border-b border-white/10 px-3.5 py-2.5">
              <span className="text-xs font-bold text-white">{labels.title}</span>
              {unreadCount > 0 && (
                <button
                  onClick={handleMarkAll}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-[#FFB800] hover:underline cursor-pointer"
                >
                  <CheckCheck className="h-3.5 w-3.5" />
                  {labels.markAll}
                </button>
              )}
            </div>

            <div className="max-h-80 overflow-y-auto divide-y divide-white/5">
              {items.length === 0 ? (
                <div className="px-4 py-8 text-center text-xs text-zinc-500">{labels.empty}</div>
              ) : (
                items.map((n) => {
                  const Icon = getCategoryIcon(n.category);
                  return (
                    <button
                      key={n.recipientId}
                      onClick={() => handleOpenItem(n)}
                      className={`flex w-full items-start gap-3 px-3.5 py-2.5 text-left transition-colors hover:bg-white/5 cursor-pointer ${
                        !n.isRead ? "bg-[#FFB800]/[0.06]" : ""
                      }`}
                    >
                      <div
                        className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                          !n.isRead ? "bg-[#FFB800]/20 text-[#FFB800]" : "bg-white/5 text-zinc-400"
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-xs font-semibold text-white">
                            {titleFor(n)}
                          </span>
                          <span className="shrink-0 text-[10px] text-zinc-500">
                            {relativeTime(n.createdAt, locale)}
                          </span>
                        </div>
                        <p className="mt-0.5 line-clamp-2 text-[11px] text-zinc-400">
                          {msgFor(n)}
                        </p>
                      </div>
                      {!n.isRead && (
                        <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-[#FFB800]" />
                      )}
                    </button>
                  );
                })
              )}
            </div>

            <div className="border-t border-white/10 p-2">
              <Link
                href="/dashboard?tab=notifications"
                onClick={() => setOpen(false)}
                className="block rounded-lg bg-white/5 py-1.5 text-center text-xs font-semibold text-[#FFB800] hover:bg-white/10"
              >
                {labels.viewAll}
              </Link>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
