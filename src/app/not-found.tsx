import React from "react";
import Link from "next/link";
import Image from "next/image";

export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-2xl flex-col items-center justify-center px-4 py-20 text-center space-y-6">
      <div className="relative h-64 w-full overflow-hidden rounded-3xl border border-[#FFB800]/25">
        <Image src="/images/error-404.jpg" alt="404 Lost Bee" fill className="object-cover" />
      </div>
      <h1 className="text-5xl font-extrabold text-[#FFB800]" style={{ fontFamily: "var(--font-press-start), monospace" }}>
        404
      </h1>
      <p className="text-zinc-300">ეს გვერდი ვერ მოიძებნა — ფუტკარმაც კი დაკარგა გზა.</p>
      <Link href="/" className="rounded-xl bg-[#FFB800] px-6 py-3 text-sm font-bold text-black">
        მთავარზე დაბრუნება
      </Link>
    </div>
  );
}
