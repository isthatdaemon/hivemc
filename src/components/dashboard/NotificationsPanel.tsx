"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Bell,
  Check,
  CheckCheck,
  Trash2,
  Loader2,
  ChevronLeft,
  ChevronRight,
  AlertTriangle,
  RefreshCw,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import {
  deleteAllNotificationsAction,
  deleteNotificationAction,
  getMyNotificationsAction,
  markAllNotificationsReadAction,
  markNotificationReadAction,
  type NotificationItem,
} from "@/actions/notifications";

const CATEGORIES = [
  "all",
  "purchase",
  "delivery",
  "coins",
  "gift",
  "rank",
  "punishment",
  "support",
  "bug_report",
  "security",
  "announcement",
];

export default function NotificationsPanel({ initialSelectedId }: { initialSelectedId?: string | null }) {
  const { user, locale, pushToast } = useApp();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [total, setTotal] = useState(0);
  const [unreadCount, setUnreadCount] = useState(0);
  const [category, setCategory] = useState("all");
  const [readFilter, setReadFilter] = useState<"all" | "unread" | "read">("all");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [selected, setSelected] = useState<NotificationItem | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await getMyNotificationsAction({ category, readFilter, page, pageSize: 12 });
      if (!res.ok || !res.data) {
        setErrorMsg(
          res.message ||
            (locale === "ka"
              ? "შეტყობინებების ჩატვირთვა ვერ მოხერხდა."
              : locale === "ru"
              ? "Не удалось загрузить уведомления."
              : "Failed to load notifications.")
        );
        setItems([]);
        setLoading(false);
        return;
      }
      setItems(res.data.items);
      setTotal(res.data.total);
      setUnreadCount(res.data.unreadCount);
      if (initialSelectedId) {
        const hit = res.data.items.find((x) => x.recipientId === initialSelectedId);
        if (hit) setSelected(hit);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Unexpected error loading notifications.");
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [category, readFilter, page, initialSelectedId, locale]);

  useEffect(() => {
    load();
  }, [load]);

  // Keep panel synced via Supabase Realtime
  useEffect(() => {
    if (!user) return;
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;
    const channel = supabase
      .channel(`notif_panel_${user.id}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "notification_recipients",
          filter: `user_id=eq.${user.id}`,
        },
        () => {
          void load();
        }
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [user, load]);

  const titleFor = (n: NotificationItem) =>
    locale === "ka" ? n.titleKa : locale === "ru" ? n.titleRu : n.titleEn;
  const msgFor = (n: NotificationItem) =>
    locale === "ka" ? n.messageKa : locale === "ru" ? n.messageRu : n.messageEn;

  const handleRead = async (n: NotificationItem) => {
    setSelected(n);
    if (!n.isRead) {
      const res = await markNotificationReadAction(n.recipientId);
      if (res.ok) {
        setItems((prev) =>
          prev.map((x) => (x.recipientId === n.recipientId ? { ...x, isRead: true } : x))
        );
        setUnreadCount((c) => Math.max(0, c - 1));
      }
    }
  };

  const handleMarkAll = async () => {
    const res = await markAllNotificationsReadAction();
    if (!res.ok) {
      pushToast(res.message || "Failed", "error");
      return;
    }
    pushToast(locale === "ka" ? "ყველა მონიშნულია წაკითხულად" : "All marked as read", "success");
    void load();
  };

  const handleDeleteAll = async () => {
    if (!confirm(locale === "ka" ? "წაიშალოს ყველა შეტყობინება?" : locale === "ru" ? "Удалить все уведомления?" : "Delete all notifications permanently?")) return;
    const res = await deleteAllNotificationsAction();
    if (!res.ok) {
      pushToast(res.message || "Failed to delete all", "error");
      return;
    }
    setItems([]);
    setTotal(0);
    setUnreadCount(0);
    setSelected(null);
    pushToast(locale === "ka" ? "ყველა შეტყობინება წაიშალა" : "All notifications deleted", "success");
  };

  const handleDelete = async (recipientId: string) => {
    const res = await deleteNotificationAction(recipientId);
    if (!res.ok) {
      pushToast(res.message || "Delete failed", "error");
      return;
    }
    setItems((prev) => prev.filter((x) => x.recipientId !== recipientId));
    if (selected?.recipientId === recipientId) setSelected(null);
    pushToast(locale === "ka" ? "წაშლილია" : "Deleted", "info");
  };

  const totalPages = Math.max(1, Math.ceil(total / 12));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Bell className="h-5 w-5 text-[#FFB800]" />
          <h2 className="text-lg font-bold text-white">
            {locale === "ka" ? "შეტყობინებები" : locale === "ru" ? "Уведомления" : "Notifications"}
          </h2>
          {unreadCount > 0 && (
            <span className="rounded-full bg-[#FFB800]/20 px-2 py-0.5 text-xs font-bold text-[#FFB800]">
              {unreadCount} unread
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => void load()}
            title="Refresh"
            className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#0D0D0F] px-2.5 py-1.5 text-xs text-zinc-300 hover:text-white cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          </button>
          {items.length > 0 && (
            <button
              onClick={handleDeleteAll}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-1.5 text-xs font-semibold text-rose-400 hover:bg-rose-500/20 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
              {locale === "ka" ? "ყველას წაშლა" : locale === "ru" ? "Удалить все" : "Delete All"}
            </button>
          )}
          {unreadCount > 0 && (
            <button
              onClick={handleMarkAll}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#FFB800]/40 bg-[#FFB800]/10 px-3 py-1.5 text-xs font-semibold text-[#FFB800] hover:bg-[#FFB800]/20 cursor-pointer"
            >
              <CheckCheck className="h-3.5 w-3.5" />
              {locale === "ka" ? "ყველას წაკითხვა" : locale === "ru" ? "Прочитать все" : "Mark all read"}
            </button>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2">
        <select
          value={category}
          onChange={(e) => {
            setCategory(e.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-white/10 bg-[#0D0D0F] px-3 py-1.5 text-xs text-white outline-none focus:border-[#FFB800]"
        >
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c === "all" ? "All Categories" : c.replace("_", " ").toUpperCase()}
            </option>
          ))}
        </select>
        {(["all", "unread", "read"] as const).map((f) => (
          <button
            key={f}
            onClick={() => {
              setReadFilter(f);
              setPage(1);
            }}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize cursor-pointer ${
              readFilter === f
                ? "bg-[#FFB800] text-black"
                : "border border-white/10 bg-[#0D0D0F] text-zinc-300 hover:text-white"
            }`}
          >
            {f}
          </button>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-2 lg:col-span-2">
          {loading ? (
            <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-white/10 bg-[#0D0D0F] py-12 text-xs text-zinc-400">
              <Loader2 className="h-6 w-6 animate-spin text-[#FFB800]" />
              <span>{locale === "ka" ? "იტვირთება..." : locale === "ru" ? "Загрузка..." : "Loading notifications..."}</span>
            </div>
          ) : errorMsg ? (
            <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-rose-500/30 bg-rose-500/10 p-6 text-center text-xs text-rose-200">
              <AlertTriangle className="h-6 w-6 text-rose-400" />
              <p>{errorMsg}</p>
              <button
                onClick={() => void load()}
                className="rounded-lg bg-rose-500 px-3 py-1.5 text-xs font-bold text-white hover:brightness-110 cursor-pointer"
              >
                {locale === "ka" ? "თავიდან ცდა" : locale === "ru" ? "Повторить" : "Retry"}
              </button>
            </div>
          ) : items.length === 0 ? (
            <div className="rounded-xl border border-white/10 bg-[#0D0D0F] p-8 text-center text-sm text-zinc-500">
              {locale === "ka" ? "შეტყობინებები არ მოიძებნა." : locale === "ru" ? "Уведомления не найдены." : "No notifications found."}
            </div>
          ) : (
            items.map((n) => (
              <div
                key={n.recipientId}
                onClick={() => handleRead(n)}
                className={`flex cursor-pointer items-start justify-between gap-3 rounded-xl border p-3.5 transition ${
                  selected?.recipientId === n.recipientId
                    ? "border-[#FFB800] bg-[#FFB800]/10"
                    : !n.isRead
                    ? "border-[#FFB800]/30 bg-[#18181B]"
                    : "border-white/10 bg-[#0D0D0F] hover:border-white/20"
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    {!n.isRead && <span className="h-2 w-2 rounded-full bg-[#FFB800]" />}
                    <span className="truncate text-sm font-semibold text-white">{titleFor(n)}</span>
                    <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] uppercase text-zinc-300">
                      {n.category.replace("_", " ")}
                    </span>
                  </div>
                  <p className="mt-1 line-clamp-2 text-xs text-zinc-400">{msgFor(n)}</p>
                  <p className="mt-1 text-[10px] text-zinc-500">
                    {new Date(n.createdAt).toLocaleString()} • {n.createdByName}
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  {!n.isRead && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleRead(n);
                      }}
                      title="Mark read"
                      className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/10 hover:text-emerald-400 cursor-pointer"
                    >
                      <Check className="h-4 w-4" />
                    </button>
                  )}
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDelete(n.recipientId);
                    }}
                    title="Delete"
                    className="rounded-lg p-1.5 text-zinc-400 hover:bg-red-500/15 hover:text-red-400 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))
          )}

          {totalPages > 1 && (
            <div className="flex items-center justify-between pt-2 text-xs text-zinc-400">
              <span>
                Page {page} / {totalPages}
              </span>
              <div className="flex gap-1.5">
                <button
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                  className="rounded-lg border border-white/10 p-1.5 disabled:opacity-40 cursor-pointer"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="rounded-lg border border-white/10 p-1.5 disabled:opacity-40 cursor-pointer"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="rounded-xl border border-white/10 bg-[#0D0D0F] p-4">
          {selected ? (
            <div className="space-y-3">
              <span className="inline-block rounded bg-[#FFB800]/15 px-2 py-0.5 text-[10px] font-bold uppercase text-[#FFB800]">
                {selected.category.replace("_", " ")} • {selected.priority}
              </span>
              <h3 className="text-base font-bold text-white">{titleFor(selected)}</h3>
              <p className="text-sm leading-relaxed text-zinc-300">{msgFor(selected)}</p>
              <p className="text-xs text-zinc-500">
                {selected.createdByName} • {new Date(selected.createdAt).toLocaleString()}
              </p>
            </div>
          ) : (
            <p className="py-8 text-center text-xs text-zinc-500">
              {locale === "ka"
                ? "დეტალების სანახავად აირჩიეთ შეტყობინება."
                : locale === "ru"
                ? "Выберите уведомление для просмотра."
                : "Select a notification to view details."}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
