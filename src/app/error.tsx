"use client";

import React from "react";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="mx-auto max-w-md px-4 py-24 text-center space-y-4">
      <h2 className="text-2xl font-bold text-[#FFB800]">დაფიქსირდა შეცდომა</h2>
      <p className="text-sm text-zinc-400">სცადე გვერდის თავიდან ჩატვირთვა.</p>
      <button onClick={reset} className="rounded-xl bg-[#FFB800] px-5 py-2.5 text-sm font-bold text-black cursor-pointer">
        თავიდან ცდა
      </button>
    </div>
  );
}
