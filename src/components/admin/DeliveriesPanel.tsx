"use client";

import React, { useCallback, useEffect, useState } from "react";
import { PackageCheck, RefreshCw, Loader2, FileText, Clock, Send } from "lucide-react";
import { useApp } from "@/context/AppContext";
import {
  adminCreateManualDeliveryAction,
  adminGetDeliveryLogsAction,
  adminListDeliveriesAction,
  adminProcessExpiringRanksAction,
  adminRetryDeliveryAction,
  founderSetDeliveryStatusAction,
  type AdminDeliveryRow,
  type DeliveryLogRow,
} from "@/actions/deliveries";

const STATUS_BADGE: Record<string, string> = {
  pending: "bg-amber-500/15 text-amber-400",
  processing: "bg-sky-500/15 text-sky-400",
  delivered: "bg-emerald-500/15 text-emerald-400",
  failed: "bg-rose-500/15 text-rose-400",
  cancelled: "bg-zinc-500/15 text-zinc-400",
  refunded: "bg-purple-500/15 text-purple-300",
};

export default function DeliveriesPanel() {
  const { user, locale, pushToast } = useApp();
  const isFounder = (user?.role || '').toLowerCase() === 'founder';
  const [rows, setRows] = useState<AdminDeliveryRow[]>([]);
  const [status, setStatus] = useState("all");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [logs, setLogs] = useState<DeliveryLogRow[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [checkingRanks, setCheckingRanks] = useState(false);

  // Manual Delivery form state
  const [targetQuery, setTargetQuery] = useState("");
  const [itemName, setItemName] = useState("");
  const [targetServerId, setTargetServerId] = useState("hive-tech");
  const [quantity, setQuantity] = useState("1");
  const [durationDays, setDurationDays] = useState("");
  const [command, setCommand] = useState("");
  const [customMessage, setCustomMessage] = useState("");
  const [reason, setReason] = useState("");
  const [sendingManual, setSendingManual] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const res = await adminListDeliveriesAction({ status, search });
    if (res.ok && res.data) setRows(res.data);
    setLoading(false);
  }, [status, search]);

  useEffect(() => {
    load();
  }, [load]);

  const openLogs = async (id: string) => {
    setSelectedId(id);
    const res = await adminGetDeliveryLogsAction(id);
    if (res.ok && res.data) setLogs(res.data);
  };

  const handleOverrideStatus = async (id: string, newStatus: AdminDeliveryRow["status"]) => {
    const promptMsg =
      locale === "ka"
        ? `სტატუსის შეცვლა -> ${newStatus}. შეიყვანეთ მიზეზი (სავალდებულოა):`
        : locale === "ru"
        ? `Смена статуса -> ${newStatus}. Укажите причину (обязательно):`
        : `Change status to ${newStatus}. Enter reason (required):`;
    const reason = prompt(promptMsg);
    if (!reason || reason.trim().length < 2) return;
    const res = await founderSetDeliveryStatusAction({ deliveryId: id, newStatus, reason: reason.trim() });
    if (!res.ok) {
      pushToast(res.message || "Override failed", "error");
      return;
    }
    pushToast(`Status updated to ${newStatus}.`, "success");
    void load();
  };

  const handleRetry = async (id: string) => {
    const res = await adminRetryDeliveryAction(id);
    if (!res.ok) {
      pushToast(res.message || "Retry failed", "error");
      return;
    }
    pushToast("Delivery re-queued safely.", "success");
    load();
  };

  const handleCheckExpiring = async () => {
    setCheckingRanks(true);
    const res = await adminProcessExpiringRanksAction();
    setCheckingRanks(false);
    if (!res.ok || !res.data) {
      pushToast(res.message || "Failed to process ranks", "error");
      return;
    }
    pushToast(`Ranks processed: ${res.data.expired} expired, ${res.data.reminded} reminded.`, "success");
  };

  const handleManualDelivery = async (e: React.FormEvent) => {
    e.preventDefault();
    setSendingManual(true);
    const res = await adminCreateManualDeliveryAction({
      targetQuery,
      itemName,
      targetServerId: targetServerId === "network" ? null : targetServerId,
      deliveryType: command.trim() ? "command" : "entitlement",
      commands: command.trim() ? [command.trim()] : [],
      quantity: Math.max(1, Number(quantity) || 1),
      durationDays: durationDays ? Number(durationDays) : null,
      customMessage: customMessage.trim() || undefined,
      reason: reason.trim(),
    });
    setSendingManual(false);
    if (!res.ok || !res.data) {
      pushToast(res.message || "Manual delivery failed", "error");
      return;
    }
    pushToast(`Queued manual delivery for ${res.data.username}.`, "success");
    setTargetQuery("");
    setItemName("");
    setQuantity("1");
    setDurationDays("");
    setCommand("");
    setCustomMessage("");
    setReason("");
    load();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <PackageCheck className="h-5 w-5 text-[#FFB800]" />
          <h2 className="text-lg font-bold text-white">Manual & Automatic Deliveries</h2>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={handleCheckExpiring}
            disabled={checkingRanks}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#FFB800]/40 bg-[#FFB800]/10 px-3 py-1.5 text-xs font-semibold text-[#FFB800] hover:bg-[#FFB800]/20 cursor-pointer"
          >
            {checkingRanks ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Clock className="h-3.5 w-3.5" />}
            Check Expiring Ranks
          </button>
          <button
            onClick={load}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#0D0D0F] px-3 py-1.5 text-xs text-zinc-300 hover:text-white cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </button>
        </div>
      </div>

      {/* Manual Delivery Form (never deducts Hive Coins) */}
      <form
        onSubmit={handleManualDelivery}
        className="rounded-xl border border-[#FFB800]/25 bg-[#0D0D0F] p-4 space-y-3"
      >
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#FFB800]">
            Manual Delivery (No HC Deducted)
          </h3>
        </div>
        <div className="grid gap-2.5 sm:grid-cols-4">
          <input
            required
            value={targetQuery}
            onChange={(e) => setTargetQuery(e.target.value)}
            placeholder="Username or UUID *"
            className="rounded-lg border border-white/10 bg-[#18181B] px-3 py-2 text-xs text-white"
          />
          <input
            required
            value={itemName}
            onChange={(e) => setItemName(e.target.value)}
            placeholder="Item / Rank / Key Name *"
            className="rounded-lg border border-white/10 bg-[#18181B] px-3 py-2 text-xs text-white"
          />
          <select
            value={targetServerId}
            onChange={(e) => setTargetServerId(e.target.value)}
            className="rounded-lg border border-white/10 bg-[#18181B] px-3 py-2 text-xs text-white"
          >
            <option value="hive-tech">Hive Tech (Youer 1.21.1)</option>
            <option value="network">Network-Wide</option>
          </select>
          <div className="grid grid-cols-2 gap-2">
            <input
              type="number"
              min={1}
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              placeholder="Qty"
              className="rounded-lg border border-white/10 bg-[#18181B] px-3 py-2 text-xs text-white"
            />
            <input
              type="number"
              min={1}
              value={durationDays}
              onChange={(e) => setDurationDays(e.target.value)}
              placeholder="Days"
              className="rounded-lg border border-white/10 bg-[#18181B] px-3 py-2 text-xs text-white"
            />
          </div>
        </div>
        <div className="grid gap-2.5 sm:grid-cols-3">
          <input
            value={command}
            onChange={(e) => setCommand(e.target.value)}
            placeholder="Optional command (use {uuid}, {username}, {qty})"
            className="rounded-lg border border-white/10 bg-[#18181B] px-3 py-2 text-xs text-white"
          />
          <input
            value={customMessage}
            onChange={(e) => setCustomMessage(e.target.value)}
            placeholder="Custom message to player (optional)"
            className="rounded-lg border border-white/10 bg-[#18181B] px-3 py-2 text-xs text-white"
          />
          <input
            required
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Admin reason (required) *"
            className="rounded-lg border border-white/10 bg-[#18181B] px-3 py-2 text-xs text-white"
          />
        </div>
        <button
          type="submit"
          disabled={sendingManual}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#FFB800] px-4 py-2 text-xs font-bold text-black hover:brightness-110 disabled:opacity-50 cursor-pointer"
        >
          {sendingManual ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
          Queue Manual Delivery
        </button>
      </form>

      <div className="flex flex-wrap gap-2">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search username or item..."
          className="rounded-lg border border-white/10 bg-[#0D0D0F] px-3 py-1.5 text-xs text-white outline-none focus:border-[#FFB800]"
        />
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="rounded-lg border border-white/10 bg-[#0D0D0F] px-3 py-1.5 text-xs text-white outline-none focus:border-[#FFB800]"
        >
          <option value="all">All Statuses</option>
          <option value="pending">Pending</option>
          <option value="processing">Processing</option>
          <option value="delivered">Delivered</option>
          <option value="failed">Failed</option>
          <option value="cancelled">Cancelled</option>
          <option value="refunded">Refunded</option>
        </select>
      </div>

      <div className="overflow-x-auto rounded-xl border border-white/10 bg-[#0D0D0F]">
        {loading ? (
          <div className="flex justify-center py-10">
            <Loader2 className="h-6 w-6 animate-spin text-[#FFB800]" />
          </div>
        ) : rows.length === 0 ? (
          <p className="py-10 text-center text-xs text-zinc-500">No deliveries found.</p>
        ) : (
          <table className="w-full text-left text-xs">
            <thead className="border-b border-white/10 text-zinc-400">
              <tr>
                <th className="px-3 py-2.5">Player</th>
                <th className="px-3 py-2.5">Item</th>
                <th className="px-3 py-2.5">Server</th>
                <th className="px-3 py-2.5">Status</th>
                <th className="px-3 py-2.5">Attempts</th>
                <th className="px-3 py-2.5">Created</th>
                <th className="px-3 py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 text-zinc-200">
              {rows.map((d) => (
                <tr key={d.id} className="hover:bg-white/[0.03]">
                  <td className="px-3 py-2.5 font-semibold">{d.username}</td>
                  <td className="px-3 py-2.5">{d.itemName}</td>
                  <td className="px-3 py-2.5 text-zinc-400">{d.targetServerId || "Network"}</td>
                  <td className="px-3 py-2.5">
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${STATUS_BADGE[d.status]}`}>
                      {d.status}
                    </span>
                  </td>
                  <td className="px-3 py-2.5">{d.attempts}/{d.maxAttempts}</td>
                  <td className="px-3 py-2.5 text-zinc-500">{new Date(d.createdAt).toLocaleString()}</td>
                  <td className="px-3 py-2.5 text-right space-x-1.5">
                    <button
                      onClick={() => openLogs(d.id)}
                      className="inline-flex items-center gap-1 rounded border border-white/10 px-2 py-1 text-[11px] text-zinc-300 hover:text-white cursor-pointer"
                    >
                      <FileText className="h-3 w-3" />
                      Logs
                    </button>
                    {isFounder && (
                      <select
                        value={d.status}
                        onChange={(e) => handleOverrideStatus(d.id, e.target.value as AdminDeliveryRow["status"])}
                        aria-label="Override status"
                        className="rounded border border-[#FFB800]/40 bg-[#18181B] px-1.5 py-1 text-[10px] text-[#FFB800] cursor-pointer"
                      >
                        <option value="pending">pending</option>
                        <option value="processing">processing</option>
                        <option value="delivered">delivered</option>
                        <option value="failed">failed</option>
                        <option value="cancelled">cancelled</option>
                        <option value="refunded">refunded</option>
                      </select>
                    )}
                    {d.status === "failed" && (
                      <button
                        onClick={() => handleRetry(d.id)}
                        className="rounded bg-[#FFB800] px-2 py-1 text-[11px] font-bold text-black hover:brightness-110 cursor-pointer"
                      >
                        Retry
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {selectedId && (
        <div className="rounded-xl border border-white/10 bg-[#0D0D0F] p-4 space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold text-[#FFB800]">Delivery Logs</h3>
            <button onClick={() => setSelectedId(null)} className="text-xs text-zinc-400 hover:text-white cursor-pointer">
              Close
            </button>
          </div>
          {logs.length === 0 ? (
            <p className="text-xs text-zinc-500">No log entries.</p>
          ) : (
            logs.map((l) => (
              <div key={l.id} className="rounded-lg bg-[#18181B] p-2 text-xs text-zinc-300 flex justify-between gap-2">
                <span>
                  <strong className="uppercase text-[#FFB800]">{l.status}</strong> — {l.message}
                </span>
                <span className="shrink-0 text-[10px] text-zinc-500">{new Date(l.createdAt).toLocaleString()}</span>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
