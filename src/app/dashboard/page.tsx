"use client";

import React from "react";
import Image from "next/image";
import { LogOut, Clock, Calendar, Coins, User } from "lucide-react";
import { useApp } from "@/context/AppContext";

export default function DashboardPage() {
  const { t, user, logoutMock, setAuthModal, pushToast } = useApp();

  if (!user) {
    return (
      <div className="mx-auto max-w-md px-4 py-24 text-center space-y-4">
        <h1 className="text-2xl font-bold text-white">{t.auth.loginTitle}</h1>
        <button
          onClick={() => setAuthModal("login")}
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#FFB800] to-[#FF8A00] px-6 py-3 text-sm font-bold text-black cursor-pointer"
        >
          <User className="h-4 w-4" />
          {t.nav.account}
        </button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-white/10 bg-[#18181B] p-6">
        <div className="flex items-center gap-4">
          <Image src="/images/auth-art.jpg" alt={user.username} width={72} height={72} className="h-18 w-18 rounded-2xl object-cover border border-[#FFB800]/40" />
          <div>
            <h1 className="text-2xl font-extrabold text-white">{user.username}</h1>
            <p className="text-sm font-bold" style={{ color: user.rankColor }}>{user.rank}</p>
            <p className="text-xs text-zinc-400">{user.email}</p>
          </div>
        </div>
        <button onClick={logoutMock} className="inline-flex items-center gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-2 text-sm font-semibold text-red-300 cursor-pointer">
          <LogOut className="h-4 w-4" /> {t.dashboard.logout}
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-white/10 bg-[#18181B] p-5">
          <Coins className="h-5 w-5 text-[#FFB800]" />
          <p className="mt-2 text-2xl font-extrabold text-[#FFB800]">{user.hiveCoins.toLocaleString()} HC</p>
          <p className="text-xs text-zinc-400">{t.dashboard.balance}</p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-[#18181B] p-5">
          <Clock className="h-5 w-5 text-[#22C55E]" />
          <p className="mt-2 text-2xl font-extrabold text-white">{user.playtimeHours} {t.dashboard.hours}</p>
          <p className="text-xs text-zinc-400">{t.dashboard.playtime}</p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-[#18181B] p-5">
          <Calendar className="h-5 w-5 text-sky-400" />
          <p className="mt-2 text-2xl font-extrabold text-white">{user.registeredAt}</p>
          <p className="text-xs text-zinc-400">{t.dashboard.registered}</p>
        </div>
      </div>

      <div className="rounded-2xl border border-white/10 bg-[#18181B] p-6">
        <h2 className="mb-4 text-lg font-bold text-white">{t.dashboard.purchases}</h2>
        <div className="space-y-2.5">
          {user.purchases.map((p) => (
            <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#0D0D0F] px-4 py-3 text-sm">
              <span className="font-semibold text-white">{p.item}</span>
              <span className="text-xs text-zinc-400">{p.date}</span>
              <span className="font-bold text-[#FFB800]">{p.amountHC} HC</span>
            </div>
          ))}
        </div>
      </div>

      <div id="settings" className="rounded-2xl border border-white/10 bg-[#18181B] p-6 space-y-4">
        <h2 className="text-lg font-bold text-white">{t.dashboard.changePassword}</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <input type="password" placeholder="••••••••" className="rounded-xl border border-white/10 bg-[#0D0D0F] px-3 py-2.5 text-sm text-white" />
          <button onClick={() => pushToast(t.dashboard.saved, "success")} className="rounded-xl bg-[#FFB800] py-2.5 text-sm font-bold text-black cursor-pointer">
            {t.dashboard.save}
          </button>
        </div>
      </div>
    </div>
  );
}
