import React from "react";

export default function Loading() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-16 space-y-6 animate-pulse">
      <div className="h-12 w-2/3 rounded-xl bg-white/10" />
      <div className="h-64 w-full rounded-2xl bg-white/5" />
      <div className="grid gap-4 md:grid-cols-3">
        <div className="h-44 rounded-2xl bg-white/5" />
        <div className="h-44 rounded-2xl bg-white/5" />
        <div className="h-44 rounded-2xl bg-white/5" />
      </div>
    </div>
  );
}
