"use client";

import React from "react";
import Link from "next/link";
import { ShieldCheck, ArrowLeft, Mail, Calendar } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { SITE_CONFIG } from "@/data/mockData";

const CONTENT = {
  ka: {
    title: "კონფიდენციალურობის პოლიტიკა",
    subtitle: "როგორ ვაგროვებთ, ვინახავთ და ვიცავთ თქვენს პერსონალურ მონაცემებს Hive Modded MC-ში.",
    effective: "ძალაშია: 2026-01-01",
    updated: "ბოლო განახლება: 2026-12-30",
    back: "მთავარზე დაბრუნება",
    sections: [
      {
        h: "1. შეგროვებული მონაცემები",
        p: "ჩვენ ვინახავთ მხოლოდ სერვისის ფუნქციონირებისთვის აუცილებელ მონაცემებს: ელფოსტის მისამართს, მომხმარებლის სახელს, მუდმივ Minecraft UUID-ს, ატვირთულ სკინს/კეიპს, ტრანზაქციებისა და სასჯელების ისტორიას, აგრეთვე უსაფრთხოების ლოგებს (შესვლის დრო და IP მისამართი).",
      },
      {
        h: "2. მონაცემთა გამოყენება",
        p: "მონაცემები გამოიყენება ავთენტიფიკაციისთვის, ლაუნჩერისა და სერვერის სინქრონიზაციისთვის, შენაძენების ავტომატური მიწოდებისთვის, ბაგებისა და მხარდაჭერის ბილეთების განხილვისთვის და თაღლითობის პრევენციისთვის.",
      },
      {
        h: "3. უსაფრთხოება და შენახვა",
        p: "პაროლები დაცულია თანამედროვე კრიპტოგრაფიული ჰეშირებით Supabase Auth-ის მეშვეობით. სესიები და შიდა API-ები დაცულია Row Level Security (RLS) პოლიტიკებითა და სერვერის მხრიდან შემოწმებებით.",
      },
      {
        h: "4. მესამე მხარეებთან გაზიარება",
        p: "ჩვენ არ ვყიდით მოთამაშეთა მონაცემებს. მონაცემები შეიძლება დამუშავდეს მხოლოდ ჩვენი ტექნიკური ინფრასტრუქტურის (Supabase, Vercel) და საგადახდო პროვაიდერების მიერ.",
      },
      {
        h: "5. თქვენი უფლებები",
        p: "თქვენ გაქვთ უფლება მოითხოვოთ თქვენი მონაცემების ასლი ან გასწორება. დაგვიკავშირდით ელფოსტაზე ან Discord-ის მხარდაჭერის სერვერზე.",
      },
    ],
  },
  en: {
    title: "Privacy Policy",
    subtitle: "How Hive Modded MC collects, stores, and protects your personal and gameplay data.",
    effective: "Effective: 2026-01-01",
    updated: "Last Updated: 2026-12-30",
    back: "Back to Home",
    sections: [
      {
        h: "1. Data We Collect",
        p: "We collect only what is needed to operate our platform: email address, username, permanent Minecraft UUID, uploaded skins/capes, purchase and wallet history, moderation records, bug reports, and security login logs (timestamp and IP address).",
      },
      {
        h: "2. How We Use Your Data",
        p: "Your data powers account authentication, launcher and Yggdrasil server synchronization, automatic purchase delivery, real-time notifications, support/bug tracking, and anti-abuse security.",
      },
      {
        h: "3. Security & Storage",
        p: "Passwords are hashed and managed securely via Supabase Auth. Database tables are protected by Row Level Security (RLS), and sensitive actions are strictly verified server-side.",
      },
      {
        h: "4. Third-Party Services",
        p: "We never sell your personal data. Essential data is processed only by infrastructure partners (Supabase, Vercel) required to host and secure Hive Modded MC.",
      },
      {
        h: "5. Your Rights & Contact",
        p: "You may request access to or correction of your stored account data via our support email or official Discord server.",
      },
    ],
  },
  ru: {
    title: "Политика конфиденциальности",
    subtitle: "Как Hive Modded MC собирает, хранит и защищает ваши данные.",
    effective: "Вступает в силу: 2026-01-01",
    updated: "Обновлено: 2026-12-30",
    back: "На главную",
    sections: [
      {
        h: "1. Собираемые данные",
        p: "Мы храним только необходимые для работы сервиса данные: email, никнейм, постоянный Minecraft UUID, скины/плащи, историю покупок, наказаний, отчётов об ошибках и журналы безопасности (время входа и IP).",
      },
      {
        h: "2. Использование данных",
        p: "Данные используются для аутентификации, синхронизации лаунчера и серверов, автоматической доставки покупок, уведомлений, поддержки и защиты от злоупотреблений.",
      },
      {
        h: "3. Безопасность",
        p: "Пароли надёжно хэшируются через Supabase Auth. База данных защищена политиками Row Level Security (RLS).",
      },
      {
        h: "4. Передача третьим лицам",
        p: "Мы не продаём персональные данные. Обработка осуществляется только инфраструктурными провайдерами (Supabase, Vercel).",
      },
      {
        h: "5. Ваши права",
        p: "Вы можете запросить доступ к своим данным или их исправление через электронную почту или Discord-поддержку.",
      },
    ],
  },
};

export default function PrivacyPage() {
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
            <ShieldCheck className="h-6 w-6" />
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
