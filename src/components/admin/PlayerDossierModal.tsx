"use client";

import React, { useEffect, useState } from "react";
import { X, Loader2, ShieldAlert, Gift, RotateCcw, Ban, CheckCircle } from "lucide-react";
import MinecraftAvatar from "@/components/MinecraftAvatar";
import { useApp } from "@/context/AppContext";
import {
  adminResetPlayerCosmeticAction,
  adminSendGiftAction,
  adminToggleSuspendPlayerAction,
  getAdminPlayerDossierAction,
  type AdminPlayerDossier,
} from "@/actions/adminPlayerDetail";

export default function PlayerDossierModal({
  userId,
  onClose,
}: {
  userId: string | null;
  onClose: () => void;
}) {
  const { pushToast } = useApp();
  const [dossier, setDossier] = useState<AdminPlayerDossier | null>(null);
  const [loading, setLoading] = useState(false);
  const [tab, setTab] = useState<"purchases" | "punishments" | "deliveries" | "bugs" | "audit">("purchases");

  useEffect(() => {
    if (!userId) return;
    setLoading(true);
    getAdminPlayerDossierAction(userId).then((res) => {
      if (res.ok && res.data) setDossier(res.data);
      setLoading(false);
    });
  }, [userId]);

  if (!userId) return null;

  const handleReset = async (kind: "skin" | "cape") => {
    if (!confirm(`Reset this player's ${kind}?`)) return;
    const res = await adminResetPlayerCosmeticAction({ targetUserId: userId, kind });
    pushToast(res.ok ? `${kind} reset` : res.message || "Failed", res.ok ? "success" : "error");
  };

  const handleSuspend = async () => {
    if (!dossier) return;
    const suspend = dossier.profile.accountStatus !== "suspended";
    if (!confirm(`${suspend ? "Suspend" : "Reactivate"} ${dossier.profile.username}?`)) return;
    const res = await adminToggleSuspendPlayerAction({ targetUserId: userId, suspend });
    pushToast(res.ok ? "Account status updated" : res.message || "Failed", res.ok ? "success" : "error");
    if (res.ok) {
      const refreshed = await getAdminPlayerDossierAction(userId);
      if (refreshed.ok && refreshed.data) setDossier(refreshed.data);
    }
  };

  const handleQuickGift = async () => {
    const amountStr = prompt("Gift Hive Coins amount:", "100");
    if (!amountStr) return;
    const amount = Number(amountStr);
    if (!Number.isFinite(amount) || amount <= 0) return;
    const res = await adminSendGiftAction({
      targetUserId: userId,
      itemType: "coins",
      itemName: `${amount} HC Gift`,
      amount,
    });
    pushToast(res.ok ? "Gift sent!" : res.message || "Failed", res.ok ? "success" : "error");
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
      <div className="w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-2xl border border-white/10 bg-[#18181B] shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <h2 className="text-base font-bold text-white">Player Profile Dossier</h2>
          <button onClick={onClose} className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/5 hover:text-white cursor-pointer">
            <X className="h-5 w-5" />
          </button>
        </div>

        {loading || !dossier ? (
          <div className="flex justify-center py-20">
            <Loader2 className="h-8 w-8 animate-spin text-[#FFB800]" />
          </div>
        ) : (
          <div className="p-5 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-white/10 bg-[#0D0D0F] p-4">
              <div className="flex items-center gap-4">
                <MinecraftAvatar
                  skinUrl={dossier.profile.skinUrl || "/images/default-skin.png"}
                  size={56}
                  alt={dossier.profile.username}
                  className="h-14 w-14 rounded-xl"
                />
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-lg font-bold text-white">{dossier.profile.username}</h3>
                    <span className="rounded bg-[#FFB800]/20 px-2 py-0.5 text-[10px] font-bold uppercase text-[#FFB800]">
                      {dossier.profile.role}
                    </span>
                    <span className="rounded px-2 py-0.5 text-[10px] font-bold text-black" style={{ backgroundColor: dossier.profile.rankColor }}>
                      {dossier.profile.rankName}
                    </span>
                  </div>
                  <p className="text-xs text-zinc-400">{dossier.profile.email}</p>
                  <p className="font-mono text-[11px] text-zinc-500">UUID: {dossier.profile.playerUuid}</p>
                </div>
              </div>
              <div className="text-right">
                <p className="text-xl font-extrabold text-[#FFB800]">{dossier.profile.hiveCoins.toLocaleString()} HC</p>
                <p className="text-xs text-zinc-400 capitalize">Status: {dossier.profile.accountStatus}</p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <button onClick={handleQuickGift} className="inline-flex items-center gap-1.5 rounded-lg bg-[#FFB800] px-3 py-1.5 text-xs font-bold text-black cursor-pointer">
                <Gift className="h-3.5 w-3.5" /> Gift HC
              </button>
              <button onClick={() => handleReset("skin")} className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#0D0D0F] px-3 py-1.5 text-xs text-zinc-200 cursor-pointer">
                <RotateCcw className="h-3.5 w-3.5" /> Reset Skin
              </button>
              <button onClick={() => handleReset("cape")} className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#0D0D0F] px-3 py-1.5 text-xs text-zinc-200 cursor-pointer">
                <RotateCcw className="h-3.5 w-3.5" /> Reset Cape
              </button>
              <button onClick={handleSuspend} className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-1.5 text-xs font-semibold text-rose-400 cursor-pointer">
                {dossier.profile.accountStatus === "suspended" ? (
                  <><CheckCircle className="h-3.5 w-3.5" /> Reactivate</>
                ) : (
                  <><Ban className="h-3.5 w-3.5" /> Suspend</>
                )}
              </button>
            </div>

            <div className="flex flex-wrap gap-2 border-b border-white/10 pb-2">
              {(["purchases", "punishments", "deliveries", "bugs", "audit"] as const).map((k) => (
                <button
                  key={k}
                  onClick={() => setTab(k)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize cursor-pointer ${
                    tab === k ? "bg-[#FFB800] text-black" : "bg-[#0D0D0F] text-zinc-300"
                  }`}
                >
                  {k}
                </button>
              ))}
            </div>

            <div className="space-y-2 max-h-60 overflow-y-auto text-xs">
              {tab === "purchases" &&
                (dossier.purchases.length === 0 ? (
                  <p className="text-zinc-500">No purchases.</p>
                ) : (
                  dossier.purchases.map((p) => (
                    <div key={p.id} className="flex justify-between rounded-lg bg-[#0D0D0F] p-2.5">
                      <span className="font-semibold text-white">{p.itemName}</span>
                      <span className="text-[#FFB800]">{p.priceHC} HC • {new Date(p.createdAt).toLocaleDateString()}</span>
                    </div>
                  ))
                ))}
              {tab === "punishments" &&
                (dossier.punishments.length === 0 ? (
                  <p className="text-zinc-500">Clean record.</p>
                ) : (
                  dossier.punishments.map((p) => (
                    <div key={p.id} className="flex justify-between rounded-lg bg-[#0D0D0F] p-2.5">
                      <span className="inline-flex items-center gap-1.5 text-white">
                        <ShieldAlert className="h-3.5 w-3.5 text-rose-400" />
                        {p.type.toUpperCase()} — {p.reason}
                      </span>
                      <span className="text-zinc-400">{p.isActive ? "Active" : "Ended"}</span>
                    </div>
                  ))
                ))}
              {tab === "deliveries" &&
                (dossier.deliveries.length === 0 ? (
                  <p className="text-zinc-500">No deliveries.</p>
                ) : (
                  dossier.deliveries.map((d) => (
                    <div key={d.id} className="flex justify-between rounded-lg bg-[#0D0D0F] p-2.5">
                      <span className="text-white">{d.itemName}</span>
                      <span className="uppercase text-[#FFB800]">{d.status}</span>
                    </div>
                  ))
                ))}
              {tab === "bugs" &&
                (dossier.bugReports.length === 0 ? (
                  <p className="text-zinc-500">No bug reports.</p>
                ) : (
                  dossier.bugReports.map((b) => (
                    <div key={b.id} className="flex justify-between rounded-lg bg-[#0D0D0F] p-2.5">
                      <span className="text-white">{b.title}</span>
                      <span className="uppercase text-sky-400">{b.status}</span>
                    </div>
                  ))
                ))}
              {tab === "audit" &&
                (dossier.auditLogs.length === 0 ? (
                  <p className="text-zinc-500">No audit logs.</p>
                ) : (
                  dossier.auditLogs.map((a) => (
                    <div key={a.id} className="flex justify-between rounded-lg bg-[#0D0D0F] p-2.5">
                      <span className="text-white">{a.action} by {a.actor}</span>
                      <span className="text-zinc-500">{new Date(a.createdAt).toLocaleString()}</span>
                    </div>
                  ))
                ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
