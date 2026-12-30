"use client";

import React from "react";
import Link from "next/link";
import { ScrollText, ArrowLeft, Mail, Calendar } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { SITE_CONFIG } from "@/data/mockData";

const CONTENT = {
  ka: {
    title: "მომსახურების პირობები",
    subtitle: "Hive Modded MC-ის სერვერების, ვებგვერდის, ლაუნჩერისა და მაღაზიის გამოყენების წესები.",
    effective: "ძალაშია: 2026-01-01",
    updated: "ბოლო განახლება: 2026-12-30",
    back: "მთავარზე დაბრუნება",
    sections: [
      {
        h: "1. ანგარიშის პასუხისმგებლობა",
        p: "მოთამაშე სრულად პასუხისმგებელია საკუთარ ანგარიშზე, პაროლის უსაფრთხოებაზე და მისი ანგარიშით განხორციელებულ ნებისმიერ ქმედებაზე. ანგარიშის გაყიდვა, გადაცემა ან გაზიარება აკრძალულია.",
      },
      {
        h: "2. ვირტუალური ვალუტა (Hive Coins)",
        p: "Hive Coins (HC) წარმოადგენს ციფრულ, ვირტუალურ ვალუტას, რომელიც გამოიყენება მხოლოდ Hive Modded MC-ის ეკოსისტემაში (₾1 GEL = 100 HC). Hive Coins-ს არ გააჩნია რეალური ფულადი ღირებულება და არ შეიძლება გადაიცვალოს ნაღდ ფულში.",
      },
      {
        h: "3. ციფრული შენაძენები და რანკები",
        p: "მაღაზიაში შეძენილი ყველა ნივთი, გასაღები, კოსმეტიკა და რანკი არის ციფრული სერვისი. რანკები ხელმისაწვდომია თვიური (30 დღე) ან სამუდამო ვარიანტით. სამუდამო რანკი მოქმედებს პროექტის არსებობის განმავლობაში.",
      },
      {
        h: "4. სასჯელები და შეჩერება",
        p: "სერვერის წესების დარღვევის შემთხვევაში ადმინისტრაციას უფლება აქვს გასცეს გაფრთხილება, მუტი, კიკი, დროებითი ან სამუდამო ბანი. წესების დარღვევის გამო დაბლოკვა არ იძლევა შეძენილი პროდუქტების დაბრუნების უფლებას.",
      },
      {
        h: "5. ანგარიშის შეწყვეტა",
        p: "ანგარიშის წაშლის ან დეაქტივაციის მოთხოვნა ხორციელდება მხოლოდ Discord-ის ოფიციალური მხარდაჭერის ბილეთის მეშვეობით, რათა დადასტურდეს ანგარიშის მფლობელობა.",
      },
      {
        h: "6. პირობების ცვლილება",
        p: "Hive Modded MC იტოვებს უფლებას განაახლოს წინამდებარე პირობები საჭიროებისამებრ. ცვლილებები ძალაში შედის ვებგვერდზე გამოქვეყნებისთანავე.",
      },
    ],
  },
  en: {
    title: "Terms of Service",
    subtitle: "Rules governing the use of Hive Modded MC servers, website, custom launcher, and store.",
    effective: "Effective: 2026-01-01",
    updated: "Last Updated: 2026-12-30",
    back: "Back to Home",
    sections: [
      {
        h: "1. Account Responsibilities",
        p: "You are fully responsible for maintaining the confidentiality of your account credentials and for all activity conducted under your permanent UUID. Sharing, selling, or transferring accounts is strictly prohibited.",
      },
      {
        h: "2. Virtual Currency (Hive Coins)",
        p: "Hive Coins (HC) are a virtual, in-platform currency used solely within Hive Modded MC (₾1 GEL = 100 HC). Hive Coins hold no real-world monetary value and cannot be exchanged or redeemed for cash.",
      },
      {
        h: "3. Digital Purchases & Rank Subscriptions",
        p: "All store items, crate keys, cosmetics, and ranks are digital goods delivered to your Minecraft account. Purchasable ranks are offered in Monthly (30 days) or Lifetime (permanent for the active lifecycle of the server) options. Renewals extend your existing remaining duration.",
      },
      {
        h: "4. Punishments & Enforcement",
        p: "Violations of community or gameplay rules may result in warnings, mutes, kicks, temporary bans, or permanent bans. Account restrictions resulting from rule violations do not entitle the player to refunds.",
      },
      {
        h: "5. Account Termination",
        p: "Account deletion requests are handled exclusively via official Discord Support tickets to verify ownership and protect player progression.",
      },
      {
        h: "6. Updates to These Terms",
        p: "Hive Modded MC reserves the right to modify these terms at any time. Continued use of our services after updates constitutes acceptance of the revised terms.",
      },
    ],
  },
};

export default function TermsPage() {
  const { locale } = useApp();
  const c = CONTENT[locale] || CONTENT.en;

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
      <Link href="/" className="mb-6 inline-flex items-center gap-2 text-sm text-zinc-400 hover:text-[#FFB800]">
        <ArrowLeft className="h-4 w-4" />
        {c.back}
      </Link>
      <div className="rounded-2xl border border-white/10 bg-[#18181B] p-6 sm:p-10">
        <div className="mb-6 flex items-start gap-4 border-b border-white/10 pb-6">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#FFB800]/15 text-[#FFB800]">
            <ScrollText className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-white sm:text-3xl">{c.title}</h1>
            <p className="mt-1 text-sm text-zinc-400">{c.subtitle}</p>
            <div className="mt-3 flex flex-wrap gap-4 text-xs text-zinc-500">
              <span className="inline-flex items-center gap-1.5"><Calendar className="h-3.5 w-3.5" />{c.effective}</span>
              <span className="inline-flex items-center gap-1.5"><Calendar className="h-3.5 w-3.5" />{c.updated}</span>
              <span className="inline-flex items-center gap-1.5"><Mail className="h-3.5 w-3.5" />{SITE_CONFIG.email}</span>
            </div>
          </div>
        </div>
        <div className="space-y-6">
          {c.sections.map((s) => (
            <section key={s.h} className="space-y-2">
              <h2 className="text-lg font-semibold text-[#FFB800]">{s.h}</h2>
              <p className="text-sm leading-relaxed text-zinc-300">{s.p}</p>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
