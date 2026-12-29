"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Bell, Send, Loader2 } from "lucide-react";
import { useApp } from "@/context/AppContext";
import {
  adminListSentNotificationsAction,
  adminSendNotificationAction,
  type AdminSentNotificationRow,
  type NotificationCategory,
  type NotificationPriority,
} from "@/actions/notifications";

export default function AdminNotificationsPanel() {
  const { pushToast } = useApp();
  const [targetType, setTargetType] = useState<"user" | "all" | "rank" | "role">("all");
  const [targetValue, setTargetValue] = useState("");
  const [category, setCategory] = useState<NotificationCategory>("announcement");
  const [priority, setPriority] = useState<NotificationPriority>("normal");
  const [titleKa, setTitleKa] = useState("");
  const [titleEn, setTitleEn] = useState("");
  const [messageKa, setMessageKa] = useState("");
  const [messageEn, setMessageEn] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const [sending, setSending] = useState(false);
  const [history, setHistory] = useState<AdminSentNotificationRow[]>([]);

  const loadHistory = useCallback(async () => {
    const res = await adminListSentNotificationsAction();
    if (res.ok && res.data) setHistory(res.data);
  }, []);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    const res = await adminSendNotificationAction({
      targetType,
      targetValue: targetType === "all" ? null : targetValue,
      category,
      priority,
      titleKa,
      titleEn: titleEn || titleKa,
      messageKa,
      messageEn: messageEn || messageKa,
      linkUrl: linkUrl || null,
    });
    setSending(false);
    if (!res.ok || !res.data) {
      pushToast(res.message || "Failed to send", "error");
      return;
    }
    pushToast(`Sent to ${res.data.recipientCount} recipient(s).`, "success");
    setTitleKa("");
    setTitleEn("");
    setMessageKa("");
    setMessageEn("");
    setLinkUrl("");
    loadHistory();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
        <Bell className="h-5 w-5 text-[#FFB800]" />
        <h2 className="text-lg font-bold text-white">Notification Management</h2>
      </div>

      <form onSubmit={handleSend} className="rounded-xl border border-white/10 bg-[#0D0D0F] p-4 space-y-3">
        <div className="grid gap-3 sm:grid-cols-4">
          <select
            value={targetType}
            onChange={(e) => setTargetType(e.target.value as "user" | "all" | "rank" | "role")}
            className="rounded-lg border border-white/10 bg-[#18181B] px-3 py-2 text-xs text-white"
          >
            <option value="all">All Players</option>
            <option value="user">Specific Player</option>
            <option value="rank">Rank Group</option>
            <option value="role">Staff Role</option>
          </select>
          {targetType !== "all" && (
            <input
              required
              value={targetValue}
              onChange={(e) => setTargetValue(e.target.value)}
              placeholder={targetType === "user" ? "Username" : targetType === "rank" ? "nectar / royal / hive+" : "moderator / admin"}
              className="rounded-lg border border-white/10 bg-[#18181B] px-3 py-2 text-xs text-white"
            />
          )}
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as NotificationCategory)}
            className="rounded-lg border border-white/10 bg-[#18181B] px-3 py-2 text-xs text-white"
          >
            <option value="announcement">Announcement</option>
            <option value="security">Security</option>
            <option value="rank">Rank</option>
            <option value="coins">Hive Coins</option>
            <option value="gift">Gift</option>
            <option value="support">Support</option>
          </select>
          <select
            value={priority}
            onChange={(e) => setPriority(e.target.value as NotificationPriority)}
            className="rounded-lg border border-white/10 bg-[#18181B] px-3 py-2 text-xs text-white"
          >
            <option value="low">Low Priority</option>
            <option value="normal">Normal Priority</option>
            <option value="high">High Priority</option>
            <option value="urgent">Urgent</option>
          </select>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <input
            required
            value={titleKa}
            onChange={(e) => setTitleKa(e.target.value)}
            placeholder="Title (KA) *"
            className="rounded-lg border border-white/10 bg-[#18181B] px-3 py-2 text-xs text-white"
          />
          <input
            value={titleEn}
            onChange={(e) => setTitleEn(e.target.value)}
            placeholder="Title (EN)"
            className="rounded-lg border border-white/10 bg-[#18181B] px-3 py-2 text-xs text-white"
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <textarea
            required
            rows={2}
            value={messageKa}
            onChange={(e) => setMessageKa(e.target.value)}
            placeholder="Message (KA) *"
            className="rounded-lg border border-white/10 bg-[#18181B] px-3 py-2 text-xs text-white"
          />
          <textarea
            rows={2}
            value={messageEn}
            onChange={(e) => setMessageEn(e.target.value)}
            placeholder="Message (EN)"
            className="rounded-lg border border-white/10 bg-[#18181B] px-3 py-2 text-xs text-white"
          />
        </div>

        <div className="flex flex-wrap gap-3 items-center justify-between">
          <input
            value={linkUrl}
            onChange={(e) => setLinkUrl(e.target.value)}
            placeholder="Internal link (e.g. /store or /news)"
            className="flex-1 min-w-[200px] rounded-lg border border-white/10 bg-[#18181B] px-3 py-2 text-xs text-white"
          />
          <button
            type="submit"
            disabled={sending}
            className="inline-flex items-center gap-2 rounded-lg bg-[#FFB800] px-4 py-2 text-xs font-bold text-black hover:brightness-110 cursor-pointer"
          >
            {sending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
            Send Notification
          </button>
        </div>
      </form>

      <div className="overflow-x-auto rounded-xl border border-white/10 bg-[#0D0D0F]">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-white/10 text-zinc-400">
            <tr>
              <th className="px-3 py-2">Title</th>
              <th className="px-3 py-2">Target</th>
              <th className="px-3 py-2">Category</th>
              <th className="px-3 py-2">Read / Total</th>
              <th className="px-3 py-2">Sent</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5 text-zinc-200">
            {history.map((h) => (
              <tr key={h.id}>
                <td className="px-3 py-2 font-semibold">{h.titleEn || h.titleKa}</td>
                <td className="px-3 py-2 text-zinc-400">{h.targetType}{h.targetValue ? `: ${h.targetValue}` : ""}</td>
                <td className="px-3 py-2 uppercase text-[10px] text-[#FFB800]">{h.category}</td>
                <td className="px-3 py-2">{h.readCount} / {h.totalRecipients}</td>
                <td className="px-3 py-2 text-zinc-500">{new Date(h.createdAt).toLocaleString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
