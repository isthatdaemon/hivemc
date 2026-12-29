"use client";

import React from "react";
import Link from "next/link";
import { RotateCcw, ArrowLeft, Mail, Calendar } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { SITE_CONFIG } from "@/data/mockData";

const CONTENT = {
  ka: {
    title: "თანხის დაბრუნების პოლიტიკა",
    subtitle: "Hive Coins-ის, რანკებისა და ციფრული პროდუქტების დაბრუნების პირობები.",
    effective: "ძალაშია: 2026-01-01",
    updated: "ბოლო განახლება: 2026-12-30",
    back: "მთავარზე დაბრუნება",
    sections: [
      {
        h: "1. ზოგადი პრინციპი",
        p: "ვინაიდან Hive Modded MC-ის მაღაზიაში არსებული ყველა პროდუქტი (Hive Coins, რანკები, გასაღებები, კოსმეტიკა) წარმოადგენს ციფრულ საქონელს, მიწოდებული შენაძენები ზოგადად არ ექვემდებარება დაბრუნებას.",
      },
      {
        h: "2. გამონაკლისები და ტექნიკური ხარვეზები",
        p: "თუ ტექნიკური ხარვეზის გამო თანხა ორჯერ ჩამოიჭრა ან შეძენილი ნივთი არ მიეწოდა თქვენს ანგარიშს და ადმინისტრაციამ ვერ შეძლო მისი მიწოდება 48 საათის განმავლობაში, თქვენ უფლება გაქვთ მოითხოვოთ სრული ანაზღაურება ან Hive Coins-ის დაბრუნება.",
      },
      {
        h: "3. შეზღუდული ანგარიშები",
        p: "წესების დარღვევის გამო მიღებული ბანი, მუტი ან ანგარიშის შეჩერება არ წარმოადგენს თანხის დაბრუნების საფუძველს.",
      },
      {
        h: "4. დაბრუნების მოთხოვნა",
        p: "მოთხოვნის გასაგზავნად მოგვწერეთ ელფოსტაზე support@hivemodded.ge ან გახსენით ბილეთი Discord-ში, მიუთითეთ მომხმარებლის სახელი, ტრანზაქციის ID და პრობლემის აღწერა.",
      },
    ],
  },
  en: {
    title: "Refund Policy",
    subtitle: "Policies covering Hive Coins top-ups, digital ranks, and in-game purchases.",
    effective: "Effective: 2026-01-01",
    updated: "Last Updated: 2026-12-30",
    back: "Back to Home",
    sections: [
      {
        h: "1. Digital Goods Are Final",
        p: "All Hive Modded MC store purchases—including Hive Coins, ranks, crate keys, and cosmetics—are intangible digital goods delivered electronically. Once delivered, purchases are generally non-refundable.",
      },
      {
        h: "2. Exceptions & Failed Deliveries",
        p: "If you were accidentally double-charged, or if a verified purchase fails to deliver and cannot be fulfilled by staff within 48 hours, you are eligible for a full refund or Hive Coins credit.",
      },
      {
        h: "3. Rule Violations & Chargebacks",
        p: "Active bans, mutes, or suspensions resulting from rule violations do not qualify for refunds. Unauthorized payment chargebacks may result in automatic account suspension.",
      },
      {
        h: "4. How to Request a Review",
        p: "Contact support@hivemodded.ge or open a ticket in our official Discord server with your username, purchase ID, and a brief explanation. Our billing team responds within 48 hours.",
      },
    ],
  },
  ru: {
    title: "Политика возврата средств",
    subtitle: "Правила возврата Hive Coins, рангов и цифровых товаров.",
    effective: "Вступает в силу: 2026-01-01",
    updated: "Обновлено: 2026-12-30",
    back: "На главную",
    sections: [
      {
        h: "1. Общее правило",
        p: "Все товары в магазине Hive Modded MC (Hive Coins, ранги, ключи, косметика) являются цифровыми услугами. После доставки покупки возврату, как правило, не подлежат.",
      },
      {
        h: "2. Исключения и сбои доставки",
        p: "При двойном списании или невозможности доставить оплаченный товар в течение 48 часов вы имеете право на возврат средств или компенсацию в Hive Coins.",
      },
      {
        h: "3. Блокировки за нарушения",
        p: "Бан, мут или приостановка аккаунта за нарушение правил не являются основанием для возврата.",
      },
      {
        h: "4. Как подать заявку",
        p: "Напишите на support@hivemodded.ge или откройте тикет в Discord, указав никнейм, ID покупки и описание ситуации.",
      },
    ],
  },
};

export default function RefundPolicyPage() {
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
            <RotateCcw className="h-6 w-6" />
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
