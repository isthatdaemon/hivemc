"use client";

import React, { useEffect, useState } from "react";
import { Loader2, TrendingUp, Users, ShoppingBag, Coins, RefreshCw, Crown, AlertTriangle } from "lucide-react";
import { useApp } from "@/context/AppContext";
import {
  getStoreAnalyticsAction,
  type AnalyticsRange,
  type RankedProductStat,
  type StoreAnalyticsResult,
} from "@/actions/storeAdmin";

const RANGES: Array<{ key: AnalyticsRange; labelEn: string; labelKa: string }> = [
  { key: "today", labelEn: "Today", labelKa: "დღეს" },
  { key: "7d", labelEn: "Last 7 Days", labelKa: "ბოლო 7 დღე" },
  { key: "30d", labelEn: "Last 30 Days", labelKa: "ბოლო 30 დღე" },
  { key: "current_month", labelEn: "Current Month", labelKa: "მიმდინარე თვე" },
  { key: "previous_month", labelEn: "Previous Month", labelKa: "წინა თვე" },
  { key: "current_year", labelEn: "Current Year", labelKa: "მიმდინარე წელი" },
  { key: "all", labelEn: "All Time", labelKa: "ყველა დრო" },
  { key: "custom", labelEn: "Custom Range", labelKa: "თარიღების არჩევა" },
];

export default function StoreAnalyticsPanel() {
  const { locale } = useApp();
  const [range, setRange] = useState<AnalyticsRange>("30d");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [analytics, setAnalytics] = useState<StoreAnalyticsResult["data"] | null>(null);
  const [sortBy, setSortBy] = useState<"count" | "revenueHc">("count");

  const load = async (r = range, f = customFrom, t = customTo) => {
    setLoading(true);
    setError(null);
    const res = await getStoreAnalyticsAction(r, f || undefined, t || undefined);
    if (!res.ok || !res.data) {
      setError(res.error || "Failed to load analytics");
      setAnalytics(null);
    } else {
      setAnalytics(res.data);
    }
    setLoading(false);
  };

  useEffect(() => {
    if (range !== "custom") {
      void load(range);
    }
  }, [range]);

  const sortList = (list: RankedProductStat[]) =>
    [...list].sort((a, b) => b[sortBy] - a[sortBy]);

  const renderRankedTable = (title: string, rows: RankedProductStat[]) => (
    <div className="rounded-xl border border-white/10 bg-[#0D0D0F] p-4">
      <h3 className="mb-3 text-sm font-bold text-white">{title}</h3>
      {rows.length === 0 ? (
        <p className="text-xs text-zinc-500">
          {locale === "ka" ? "ამ პერიოდში გაყიდვები არ არის." : "No paid purchases in this period."}
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-white/10 text-left text-zinc-400">
                <th className="py-2 pr-3">#</th>
                <th className="py-2 pr-3">{locale === "ka" ? "პროდუქტი" : "Product"}</th>
                <th className="py-2 pr-3 text-right">{locale === "ka" ? "რაოდენობა" : "Sales"}</th>
                <th className="py-2 text-right">HC</th>
              </tr>
            </thead>
            <tbody>
              {sortList(rows).map((r, i) => (
                <tr key={r.key} className="border-b border-white/5 text-zinc-200">
                  <td className="py-2 pr-3 text-zinc-500">{i + 1}</td>
                  <td className="py-2 pr-3 font-medium">{r.name}</td>
                  <td className="py-2 pr-3 text-right font-bold text-[#FFB800]">{r.count}</td>
                  <td className="py-2 text-right text-emerald-400">{r.revenueHc.toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-white">
            {locale === "ka" ? "მაღაზიის ანალიტიკა" : "Store Analytics"}
          </h2>
          <p className="text-xs text-zinc-400">
            {locale === "ka"
              ? "ითვლება მხოლოდ რეალური გადახდილი ტრანზაქციები (ადმინისტრატორის საჩუქრები და წარუმატებელი შეკვეთები გამორიცხულია)."
              : "Calculated from completed paid purchases only (admin gifts, manual deliveries, and failed orders excluded)."}
          </p>
        </div>
        <button
          onClick={() => void load()}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#0D0D0F] px-3 py-2 text-xs font-semibold text-zinc-200 hover:border-[#FFB800]/50 cursor-pointer"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin text-[#FFB800]" : ""}`} />
          {locale === "ka" ? "განახლება" : "Refresh"}
        </button>
      </div>

      {/* Date Filters */}
      <div className="flex flex-wrap gap-1.5">
        {RANGES.map((r) => (
          <button
            key={r.key}
            onClick={() => setRange(r.key)}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
              range === r.key
                ? "bg-[#FFB800] text-black"
                : "border border-white/10 bg-[#0D0D0F] text-zinc-300 hover:text-white"
            }`}
          >
            {locale === "ka" ? r.labelKa : r.labelEn}
          </button>
        ))}
      </div>

      {range === "custom" && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-white/10 bg-[#0D0D0F] p-3">
          <input
            type="date"
            value={customFrom}
            onChange={(e) => setCustomFrom(e.target.value)}
            className="rounded-lg border border-white/10 bg-[#18181B] px-3 py-1.5 text-xs text-white"
          />
          <span className="text-zinc-500 text-xs">→</span>
          <input
            type="date"
            value={customTo}
            onChange={(e) => setCustomTo(e.target.value)}
            className="rounded-lg border border-white/10 bg-[#18181B] px-3 py-1.5 text-xs text-white"
          />
          <button
            onClick={() => void load("custom", customFrom, customTo)}
            className="rounded-lg bg-[#FFB800] px-4 py-1.5 text-xs font-bold text-black cursor-pointer"
          >
            {locale === "ka" ? "გაფილტვრა" : "Apply"}
          </button>
        </div>
      )}

      {loading ? (
        <div className="flex justify-center py-14">
          <Loader2 className="h-7 w-7 animate-spin text-[#FFB800]" />
        </div>
      ) : error ? (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-5 text-sm text-rose-200 flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 text-rose-400" />
          {error}
        </div>
      ) : analytics ? (
        <>
          {/* KPI Grid */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {[
              { label: locale === "ka" ? "სულ შეძენა" : "Purchases", value: analytics.overview.totalPurchases.toLocaleString(), icon: ShoppingBag, color: "#FFB800" },
              { label: locale === "ka" ? "დახარჯული HC" : "HC Spent", value: analytics.overview.totalHcSpent.toLocaleString(), icon: Coins, color: "#FF8A00" },
              { label: locale === "ka" ? "შემოსავალი (GEL)" : "Revenue (GEL)", value: `${analytics.overview.revenueGel.toFixed(2)} ₾`, icon: TrendingUp, color: "#22C55E" },
              { label: locale === "ka" ? "უნიკალური მყიდველი" : "Customers", value: analytics.overview.uniqueCustomers.toLocaleString(), icon: Users, color: "#38BDF8" },
              { label: locale === "ka" ? "საშ. შეძენა" : "Avg Purchase", value: `${analytics.overview.avgPurchaseHc.toLocaleString()} HC`, icon: Crown, color: "#D8B4FE" },
            ].map((k) => {
              const Icon = k.icon;
              return (
                <div key={k.label} className="rounded-xl border border-white/10 bg-[#0D0D0F] p-4">
                  <Icon className="h-4 w-4 mb-2" style={{ color: k.color }} />
                  <p className="text-xl font-extrabold text-white">{k.value}</p>
                  <p className="text-[11px] text-zinc-400">{k.label}</p>
                </div>
              );
            })}
          </div>

          {/* Secondary stats */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 text-xs">
            <div className="rounded-xl border border-white/10 bg-[#0D0D0F] p-3">
              <span className="text-zinc-400">{locale === "ka" ? "წარმატებული / წარუმატებელი" : "Success / Failed"}</span>
              <p className="mt-1 text-base font-bold text-white">
                <span className="text-[#22C55E]">{analytics.overview.successfulTx}</span> / <span className="text-rose-400">{analytics.overview.failedTx}</span>
              </p>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#0D0D0F] p-3">
              <span className="text-zinc-400">{locale === "ka" ? "დაბრუნებული" : "Refunded"}</span>
              <p className="mt-1 text-base font-bold text-amber-400">{analytics.overview.refundedTx}</p>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#0D0D0F] p-3">
              <span className="text-zinc-400">{locale === "ka" ? "აქტიური დროებითი რანგი" : "Active Temp Ranks"}</span>
              <p className="mt-1 text-base font-bold text-[#38BDF8]">{analytics.overview.activeTempRanks}</p>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#0D0D0F] p-3">
              <span className="text-zinc-400">{locale === "ka" ? "სამუდამო რანგები" : "Lifetime Ranks"}</span>
              <p className="mt-1 text-base font-bold text-[#FFB800]">{analytics.overview.lifetimeRanks}</p>
            </div>
          </div>

          {/* Visual Category & Monthly vs Lifetime Bars */}
          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-white/10 bg-[#0D0D0F] p-4 space-y-3">
              <h3 className="text-sm font-bold text-white">
                {locale === "ka" ? "კატეგორიების მიხედვით" : "Category Breakdown"}
              </h3>
              {analytics.categories.length === 0 ? (
                <p className="text-xs text-zinc-500">—</p>
              ) : (
                analytics.categories.map((c) => {
                  const maxHc = Math.max(1, ...analytics.categories.map((x) => x.revenueHc));
                  const pct = Math.round((c.revenueHc / maxHc) * 100);
                  return (
                    <div key={c.category} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="capitalize text-zinc-200">{c.category} ({c.count})</span>
                        <span className="font-bold text-[#FFB800]">{c.revenueHc.toLocaleString()} HC</span>
                      </div>
                      <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                        <div className="h-full rounded-full bg-gradient-to-r from-[#FFB800] to-[#FF8A00]" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <div className="rounded-xl border border-white/10 bg-[#0D0D0F] p-4 space-y-3">
              <h3 className="text-sm font-bold text-white">
                {locale === "ka" ? "თვიური vs სამუდამო რანგები" : "Monthly vs Lifetime Ranks"}
              </h3>
              {(() => {
                const total = Math.max(1, analytics.monthlyVsLifetime.monthly + analytics.monthlyVsLifetime.lifetime);
                const mPct = Math.round((analytics.monthlyVsLifetime.monthly / total) * 100);
                const lPct = Math.round((analytics.monthlyVsLifetime.lifetime / total) * 100);
                return (
                  <div className="space-y-3">
                    <div>
                      <div className="flex justify-between text-xs mb-1">
                        <span className="text-zinc-300">{locale === "ka" ? "თვიური" : "Monthly"}</span>
                        <span className="font-bold text-[#38BDF8]">{analytics.monthlyVsLifetime.monthly} ({mPct}%)</span>
                      </div>
                      <div className="h-2.5 rounded-full bg-white/10 overflow-hidden">
                        <div className="h-full bg-[#38BDF8]" style={{ width: `${mPct}%` }} />
                      </div>
                    </div>
                    <div>
                      <div className="flex justify-between text-xs mb-1">
                        <span className="text-zinc-300">{locale === "ka" ? "სამუდამო" : "Lifetime"}</span>
                        <span className="font-bold text-[#FFB800]">{analytics.monthlyVsLifetime.lifetime} ({lPct}%)</span>
                      </div>
                      <div className="h-2.5 rounded-full bg-white/10 overflow-hidden">
                        <div className="h-full bg-[#FFB800]" style={{ width: `${lPct}%` }} />
                      </div>
                    </div>
                  </div>
                );
              })()}
            </div>
          </div>

          {/* Sort Switcher */}
          <div className="flex items-center gap-2 text-xs">
            <span className="text-zinc-400">{locale === "ka" ? "სორტირება:" : "Sort tables by:"}</span>
            <button
              onClick={() => setSortBy("count")}
              className={`rounded-lg px-3 py-1 font-semibold cursor-pointer ${sortBy === "count" ? "bg-[#FFB800] text-black" : "bg-[#0D0D0F] text-zinc-300 border border-white/10"}`}
            >
              {locale === "ka" ? "გაყიდვებით" : "Sales Count"}
            </button>
            <button
              onClick={() => setSortBy("revenueHc")}
              className={`rounded-lg px-3 py-1 font-semibold cursor-pointer ${sortBy === "revenueHc" ? "bg-[#FFB800] text-black" : "bg-[#0D0D0F] text-zinc-300 border border-white/10"}`}
            >
              {locale === "ka" ? "შემოსავლით (HC)" : "Revenue (HC)"}
            </button>
          </div>

          {/* Ranked Tables */}
          <div className="grid gap-4 md:grid-cols-2">
            {renderRankedTable(locale === "ka" ? "ყველაზე გაყიდვადი პროდუქტები" : "Most Purchased Products", analytics.topProducts)}
            {renderRankedTable(locale === "ka" ? "ყველაზე მაღალშემოსავლიანი" : "Highest-Revenue Products", analytics.highestRevenue)}
            {renderRankedTable(locale === "ka" ? "ყველაზე გაყიდვადი რანგები" : "Most Purchased Ranks", analytics.topRanks)}
            {renderRankedTable(locale === "ka" ? "გასაღებები და კოსმეტიკა" : "Crate Keys & Cosmetics", [...analytics.topKeys, ...analytics.topCosmetics])}
          </div>
        </>
      ) : null}
    </div>
  );
}
