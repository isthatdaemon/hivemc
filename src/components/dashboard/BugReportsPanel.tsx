"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Bug, Loader2, Send, Plus } from "lucide-react";
import { useApp } from "@/context/AppContext";
import BugReportModal from "@/components/BugReportModal";
import {
  getBugReportThreadAction,
  getMyBugReportsAction,
  playerReplyBugReportAction,
  type BugMessageRow,
  type BugReportRow,
} from "@/actions/bugReports";

const STATUS_STYLE: Record<string, string> = {
  open: "bg-sky-500/15 text-sky-400",
  under_review: "bg-amber-500/15 text-amber-400",
  in_progress: "bg-[#FFB800]/15 text-[#FFB800]",
  resolved: "bg-emerald-500/15 text-emerald-400",
  rejected: "bg-rose-500/15 text-rose-400",
  closed: "bg-zinc-500/15 text-zinc-400",
};

export default function BugReportsPanel() {
  const { locale, pushToast } = useApp();
  const [reports, setReports] = useState<BugReportRow[]>([]);
  const [selected, setSelected] = useState<BugReportRow | null>(null);
  const [messages, setMessages] = useState<BugMessageRow[]>([]);
  const [reply, setReply] = useState("");
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const res = await getMyBugReportsAction();
    if (res.ok && res.data) setReports(res.data);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const openReport = async (r: BugReportRow) => {
    setSelected(r);
    const res = await getBugReportThreadAction(r.id);
    if (res.ok && res.data) setMessages(res.data);
  };

  const sendReply = async () => {
    if (!selected || reply.trim().length < 2) return;
    const res = await playerReplyBugReportAction(selected.id, reply);
    if (!res.ok) {
      pushToast(res.message || "Reply failed", "error");
      return;
    }
    setReply("");
    openReport(selected);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Bug className="h-5 w-5 text-[#FFB800]" />
          <h2 className="text-lg font-bold text-white">
            {locale === "ka" ? "ბაგის რეპორტები" : locale === "ru" ? "Отчёты об ошибках" : "My Bug Reports"}
          </h2>
        </div>
        <button
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#FFB800] px-3 py-1.5 text-xs font-bold text-black hover:brightness-110 cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" />
          {locale === "ka" ? "ახალი რეპორტი" : locale === "ru" ? "Новый отчёт" : "New Bug Report"}
        </button>
      </div>

      {loading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-[#FFB800]" />
        </div>
      ) : reports.length === 0 ? (
        <div className="rounded-xl border border-white/10 bg-[#0D0D0F] p-8 text-center text-sm text-zinc-500">
          No bug reports submitted yet.
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="space-y-2">
            {reports.map((r) => (
              <button
                key={r.id}
                onClick={() => openReport(r)}
                className={`w-full rounded-xl border p-3.5 text-left transition cursor-pointer ${
                  selected?.id === r.id
                    ? "border-[#FFB800] bg-[#FFB800]/10"
                    : "border-white/10 bg-[#0D0D0F] hover:border-white/20"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-sm font-semibold text-white">{r.title}</span>
                  <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${STATUS_STYLE[r.status] || "bg-white/10 text-zinc-300"}`}>
                    {r.status.replace("_", " ")}
                  </span>
                </div>
                <p className="mt-1 text-xs text-zinc-500">
                  {r.category.replace("_", " ")} • {new Date(r.createdAt).toLocaleDateString()}
                </p>
              </button>
            ))}
          </div>

          <div className="flex flex-col rounded-xl border border-white/10 bg-[#0D0D0F] p-4">
            {selected ? (
              <>
                <h3 className="text-base font-bold text-white">{selected.title}</h3>
                <p className="mt-1 text-xs text-zinc-400">{selected.description}</p>
                {selected.attachments.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {selected.attachments.map((url) => (
                      <a
                        key={url}
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="rounded border border-white/10 px-2 py-1 text-[11px] text-[#FFB800] hover:underline"
                      >
                        Attachment
                      </a>
                    ))}
                  </div>
                )}
                <div className="my-4 max-h-56 space-y-2 overflow-y-auto border-y border-white/10 py-3">
                  {messages.length === 0 ? (
                    <p className="text-center text-xs text-zinc-500">No replies yet.</p>
                  ) : (
                    messages.map((m) => (
                      <div key={m.id} className="rounded-lg bg-[#18181B] p-2.5 text-xs">
                        <div className="flex items-center justify-between text-[10px] text-zinc-400">
                          <span className="font-bold text-[#FFB800]">
                            {m.senderName} ({m.senderRole})
                          </span>
                          <span>{new Date(m.createdAt).toLocaleString()}</span>
                        </div>
                        <p className="mt-1 text-zinc-200">{m.message}</p>
                      </div>
                    ))
                  )}
                </div>
                <div className="flex gap-2">
                  <input
                    value={reply}
                    onChange={(e) => setReply(e.target.value)}
                    placeholder="Write a reply..."
                    className="flex-1 rounded-lg border border-white/10 bg-[#18181B] px-3 py-2 text-xs text-white outline-none focus:border-[#FFB800]"
                  />
                  <button
                    onClick={sendReply}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#FFB800] px-3 py-2 text-xs font-bold text-black cursor-pointer"
                  >
                    <Send className="h-3.5 w-3.5" />
                  </button>
                </div>
              </>
            ) : (
              <p className="py-12 text-center text-xs text-zinc-500">Select a report to view details & replies.</p>
            )}
          </div>
        </div>
      )}

      <BugReportModal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          load();
        }}
      />
    </div>
  );
}
