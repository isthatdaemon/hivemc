"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Bug, Loader2, Send } from "lucide-react";
import { useApp } from "@/context/AppContext";
import {
  adminListBugReportsAction,
  adminReplyBugReportAction,
  adminUpdateBugReportAction,
  getBugReportThreadAction,
  type BugMessageRow,
  type BugPriority,
  type BugReportRow,
  type BugStatus,
} from "@/actions/bugReports";

export default function AdminBugReportsPanel() {
  const { pushToast } = useApp();
  const [reports, setReports] = useState<BugReportRow[]>([]);
  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<BugReportRow | null>(null);
  const [messages, setMessages] = useState<BugMessageRow[]>([]);
  const [reply, setReply] = useState("");
  const [isInternal, setIsInternal] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const res = await adminListBugReportsAction({ status: statusFilter, search });
    if (res.ok && res.data) setReports(res.data);
    setLoading(false);
  }, [statusFilter, search]);

  useEffect(() => {
    load();
  }, [load]);

  const openReport = async (r: BugReportRow) => {
    setSelected(r);
    const res = await getBugReportThreadAction(r.id);
    if (res.ok && res.data) setMessages(res.data);
  };

  const updateMeta = async (patch: { status?: BugStatus; priority?: BugPriority; assignToMe?: boolean }) => {
    if (!selected) return;
    const res = await adminUpdateBugReportAction({ reportId: selected.id, ...patch });
    if (!res.ok) {
      pushToast(res.message || "Update failed", "error");
      return;
    }
    pushToast("Bug report updated", "success");
    load();
  };

  const sendReply = async () => {
    if (!selected || reply.trim().length < 2) return;
    const res = await adminReplyBugReportAction({
      reportId: selected.id,
      message: reply,
      isInternal,
    });
    if (!res.ok) {
      pushToast(res.message || "Failed to send reply", "error");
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
          <h2 className="text-lg font-bold text-white">Bug Reports Management</h2>
        </div>
        <div className="flex gap-2">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search title or player..."
            className="rounded-lg border border-white/10 bg-[#0D0D0F] px-3 py-1.5 text-xs text-white"
          />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-white/10 bg-[#0D0D0F] px-3 py-1.5 text-xs text-white"
          >
            <option value="all">All Statuses</option>
            <option value="open">Open</option>
            <option value="under_review">Under Review</option>
            <option value="in_progress">In Progress</option>
            <option value="resolved">Resolved</option>
            <option value="rejected">Rejected</option>
            <option value="closed">Closed</option>
          </select>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-2 max-h-[520px] overflow-y-auto">
          {loading ? (
            <div className="flex justify-center py-10">
              <Loader2 className="h-6 w-6 animate-spin text-[#FFB800]" />
            </div>
          ) : reports.length === 0 ? (
            <p className="py-10 text-center text-xs text-zinc-500">No bug reports found.</p>
          ) : (
            reports.map((r) => (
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
                  <span className="rounded bg-white/10 px-2 py-0.5 text-[10px] font-bold uppercase text-[#FFB800]">
                    {r.status.replace("_", " ")}
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-zinc-400">
                  by {r.username} • {r.category.replace("_", " ")} • {r.priority}
                </p>
              </button>
            ))
          )}
        </div>

        <div className="rounded-xl border border-white/10 bg-[#0D0D0F] p-4 space-y-3">
          {selected ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
                <div>
                  <h3 className="text-sm font-bold text-white">{selected.title}</h3>
                  <p className="text-[11px] text-zinc-400">
                    {selected.username} • {selected.affectedServer || "Global"}
                  </p>
                </div>
                <button
                  onClick={() => updateMeta({ assignToMe: true })}
                  className="rounded border border-[#FFB800]/40 bg-[#FFB800]/10 px-2 py-1 text-[11px] font-semibold text-[#FFB800] cursor-pointer"
                >
                  Assign to me
                </button>
              </div>
              <p className="text-xs text-zinc-300">{selected.description}</p>
              {selected.stepsToReproduce && (
                <p className="text-xs text-zinc-400">
                  <strong>Steps:</strong> {selected.stepsToReproduce}
                </p>
              )}
              <div className="flex flex-wrap gap-2">
                <select
                  defaultValue={selected.status}
                  onChange={(e) => updateMeta({ status: e.target.value as BugStatus })}
                  className="rounded-lg border border-white/10 bg-[#18181B] px-2.5 py-1.5 text-xs text-white"
                >
                  <option value="open">Open</option>
                  <option value="under_review">Under Review</option>
                  <option value="in_progress">In Progress</option>
                  <option value="resolved">Resolved</option>
                  <option value="rejected">Rejected</option>
                  <option value="closed">Closed</option>
                </select>
                <select
                  defaultValue={selected.priority}
                  onChange={(e) => updateMeta({ priority: e.target.value as BugPriority })}
                  className="rounded-lg border border-white/10 bg-[#18181B] px-2.5 py-1.5 text-xs text-white"
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                  <option value="critical">Critical</option>
                </select>
              </div>

              <div className="max-h-48 space-y-2 overflow-y-auto border-y border-white/10 py-3">
                {messages.map((m) => (
                  <div
                    key={m.id}
                    className={`rounded-lg p-2 text-xs ${
                      m.isInternal ? "border border-amber-500/30 bg-amber-500/10" : "bg-[#18181B]"
                    }`}
                  >
                    <div className="flex justify-between text-[10px] text-zinc-400">
                      <span className="font-bold text-[#FFB800]">
                        {m.senderName} {m.isInternal ? "(Internal Note)" : ""}
                      </span>
                      <span>{new Date(m.createdAt).toLocaleString()}</span>
                    </div>
                    <p className="mt-1 text-zinc-200">{m.message}</p>
                  </div>
                ))}
              </div>

              <div className="space-y-2">
                <label className="inline-flex items-center gap-1.5 text-[11px] text-zinc-400 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isInternal}
                    onChange={(e) => setIsInternal(e.target.checked)}
                  />
                  Internal staff note (hidden from player)
                </label>
                <div className="flex gap-2">
                  <input
                    value={reply}
                    onChange={(e) => setReply(e.target.value)}
                    placeholder={isInternal ? "Internal note..." : "Reply to player..."}
                    className="flex-1 rounded-lg border border-white/10 bg-[#18181B] px-3 py-2 text-xs text-white"
                  />
                  <button
                    onClick={sendReply}
                    className="rounded-lg bg-[#FFB800] px-3 py-2 text-xs font-bold text-black cursor-pointer"
                  >
                    <Send className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </>
          ) : (
            <p className="py-12 text-center text-xs text-zinc-500">Select a bug report to inspect.</p>
          )}
        </div>
      </div>
    </div>
  );
}
