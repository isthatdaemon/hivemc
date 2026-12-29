"use client";

import React from "react";
import Link from "next/link";
import {
  UserPlus,
  Download,
  LogIn,
  Package,
  Server,
  Cpu,
  Wrench,
  MessageSquare,
  ArrowRight,
  CheckCircle2,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import { SITE_CONFIG } from "@/data/mockData";

const COPY = {
  ka: {
    eyebrow: "დაწყების გზამკვლევი",
    title: "როგორ ვითამაშოთ Hive Modded MC-ზე",
    subtitle: "მიჰყევით ამ მარტივ ნაბიჯებს და შემოუერთდით ჩვენს მოდირებულ Minecraft სერვერს რამდენიმე წუთში.",
    steps: [
      {
        title: "1. შექმენით ანგარიში",
        desc: "დარეგისტრირდით ვებგვერდზე თქვენი ელფოსტით და აირჩიეთ უნიკალური Minecraft ნიკნეიმი. თქვენი მუდმივი UUID ავტომატურად სინქრონიზდება სერვერთან და ლაუნჩერთან.",
      },
      {
        title: "2. გადმოწერეთ ლაუნჩერი",
        desc: "ჩამოტვირთეთ Hive Modded MC-ის ოფიციალური Windows ლაუნჩერი (.exe) და გაუშვით ინსტალაცია.",
      },
      {
        title: "3. შედით ანგარიშში",
        desc: "გახსენით ლაუნჩერი და გაიარეთ ავტორიზაცია იგივე ელფოსტითა და პაროლით, რაც ვებგვერდზე გამოიყენეთ.",
      },
      {
        title: "4. დააინსტალირეთ მოდპაკი",
        desc: "აირჩიეთ სასურველი მოდპაკი და დააჭირეთ Download-ს. ლაუნჩერი ავტომატურად გადმოწერს საჭირო ვერსიას, მოდებსა და authlib-injector-ს.",
      },
      {
        title: "5. აირჩიეთ სერვერი და შემოგვიერთდით",
        desc: "დასრულების შემდეგ დააჭირეთ Play-ს და აირჩიეთ სერვერი თამაშში. სკინი, კეიპი და რანკი ავტომატურად გამოჩნდება.",
      },
    ],
    reqTitle: "სისტემური მოთხოვნები",
    minTitle: "მინიმალური",
    recTitle: "რეკომენდებული",
    min: ["OS: Windows 10 (64-bit)", "RAM: 8 GB (4 GB Minecraft-ისთვის)", "CPU: Intel Core i3 / Ryzen 3", "GPU: ინტეგრირებული ან GTX 750+", "ადგილი დისკზე: 5 GB თავისუფალი"],
    rec: ["OS: Windows 10 / 11 (64-bit)", "RAM: 16 GB (6–8 GB Minecraft-ისთვის)", "CPU: Intel Core i5 / Ryzen 5+", "GPU: GTX 1060 / RX 580 ან უკეთესი", "ადგილი დისკზე: 10 GB SSD"],
    troubleTitle: "ხშირი შეცდომები და გადაწყვეტა",
    troubles: [
      { q: "თამაში ითიშება ჩართვისას (Exit Code 1)", a: "შეამოწმეთ ლაუნჩერის პარამეტრებში გამოყოფილი RAM (რეკომენდებულია 4–6 GB) და დარწმუნდით, რომ ვიდეობარათის დრაივერები განახლებულია." },
      { q: "ვერ უკავშირდება სერვერს / ავტორიზაციის შეცდომა", a: "დახურეთ თამაში, გამოდით და თავიდან შედით ლაუნჩერში, რათა სესიის ტოკენი განახლდეს." },
      { q: "სკინი ან კეიპი არ ჩანს", a: "ატვირთეთ PNG ფორმატის სკინი/კეიპი თქვენს დაშბორდში და თავიდან შედით სერვერზე." },
    ],
    supportTitle: "დახმარება გჭირდებათ?",
    supportDesc: "გადადით ჩვენს ოფიციალურ Discord სერვერზე მხარდაჭერის მისაღებად.",
    supportBtn: "Discord მხარდაჭერა",
    registerBtn: "ანგარიშის შექმნა",
  },
  en: {
    eyebrow: "Getting Started",
    title: "How to Play on Hive Modded MC",
    subtitle: "Follow these five simple steps to install our custom launcher and join the modded Minecraft server in minutes.",
    steps: [
      {
        title: "1. Register Your Account",
        desc: "Create an account on the website with your email and unique Minecraft nickname. Your permanent UUID automatically syncs across the website, launcher, and server.",
      },
      {
        title: "2. Download the Launcher",
        desc: "Download the official Hive Modded MC Windows launcher (.exe) and run it to set up your isolated game folder.",
      },
      {
        title: "3. Sign In",
        desc: "Launch the app and log in with the same email and password you registered on the website.",
      },
      {
        title: "4. Install the Modpack",
        desc: "Select the modpack and click Download. The launcher automatically installs Minecraft, NeoForge, mods, and authlib-injector.",
      },
      {
        title: "5. Select Server & Play",
        desc: "Once installed, press Play and join the server directly. Your skin, cape, nickname, and rank sync automatically.",
      },
    ],
    reqTitle: "System Requirements",
    minTitle: "Minimum",
    recTitle: "Recommended",
    min: ["OS: Windows 10 (64-bit)", "RAM: 8 GB (4 GB allocated to Minecraft)", "CPU: Intel Core i3 / Ryzen 3", "GPU: Integrated / GTX 750+", "Storage: 5 GB free space"],
    rec: ["OS: Windows 10 / 11 (64-bit)", "RAM: 16 GB (6–8 GB allocated to Minecraft)", "CPU: Intel Core i5 / Ryzen 5+", "GPU: GTX 1060 / RX 580 or better", "Storage: 10 GB SSD"],
    troubleTitle: "Common Errors & Troubleshooting",
    troubles: [
      { q: "Game crashes on launch (Exit Code 1)", a: "Lower or raise allocated RAM in Launcher Settings (4–6 GB recommended) and verify your GPU drivers are up to date." },
      { q: "Invalid session / Cannot join server", a: "Close Minecraft, sign out and sign back in inside the launcher to refresh your authentication token." },
      { q: "Skin or cape is not showing", a: "Re-upload a valid PNG skin or cape in your Dashboard, then reconnect to the server." },
    ],
    supportTitle: "Still Need Help?",
    supportDesc: "Join our official Discord server and open a support ticket — our staff will help you quickly.",
    supportBtn: "Join Discord Support",
    registerBtn: "Create Account",
  },
  ru: {
    eyebrow: "Руководство",
    title: "Как начать играть на Hive Modded MC",
    subtitle: "Выполните эти 5 шагов, чтобы установить лаунчер и подключиться к серверу за несколько минут.",
    steps: [
      {
        title: "1. Создайте аккаунт",
        desc: "Зарегистрируйтесь на сайте с email и уникальным ником. Ваш постоянный UUID синхронизируется между сайтом, лаунчером и сервером.",
      },
      {
        title: "2. Скачайте лаунчер",
        desc: "Загрузите официальный Windows-лаунчер Hive Modded MC (.exe) и запустите установку.",
      },
      {
        title: "3. Войдите в аккаунт",
        desc: "Откройте лаунчер и войдите с тем же email и паролем, что и на сайте.",
      },
      {
        title: "4. Установите модпак",
        desc: "Выберите сборку и нажмите Download — лаунчер сам загрузит игру, моды и authlib-injector.",
      },
      {
        title: "5. Выберите сервер и играйте",
        desc: "Нажмите Play и подключайтесь. Скин, плащ, ник и ранг загрузятся автоматически.",
      },
    ],
    reqTitle: "Системные требования",
    minTitle: "Минимальные",
    recTitle: "Рекомендуемые",
    min: ["OS: Windows 10 (64-bit)", "RAM: 8 GB (4 GB для Minecraft)", "CPU: Intel Core i3 / Ryzen 3", "GPU: Встроенная / GTX 750+", "Диск: 5 GB свободно"],
    rec: ["OS: Windows 10 / 11 (64-bit)", "RAM: 16 GB (6–8 GB для Minecraft)", "CPU: Intel Core i5 / Ryzen 5+", "GPU: GTX 1060 / RX 580 или лучше", "Диск: 10 GB SSD"],
    troubleTitle: "Частые ошибки и решения",
    troubles: [
      { q: "Игра вылетает при запуске (Exit Code 1)", a: "Проверьте объём выделенной RAM в настройках лаунчера (рекомендуется 4–6 GB) и обновите драйверы видеокарты." },
      { q: "Ошибка сессии при входе на сервер", a: "Закройте игру, выйдите и снова войдите в лаунчер для обновления токена." },
      { q: "Не отображается скин или плащ", a: "Загрузите PNG-файл в личном кабинете и перезайдите на сервер." },
    ],
    supportTitle: "Нужна помощь?",
    supportDesc: "Присоединяйтесь к нашему официальному Discord-серверу для быстрой поддержки.",
    supportBtn: "Поддержка Discord",
    registerBtn: "Создать аккаунт",
  },
};

const STEP_ICONS = [UserPlus, Download, LogIn, Package, Server];

export default function HowToPlayPage() {
  const { locale, setAuthModal, user } = useApp();
  const c = COPY[locale] || COPY.en;

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 space-y-12">
      {/* Header */}
      <div className="text-center max-w-2xl mx-auto space-y-3">
        <p className="text-xs font-bold uppercase tracking-widest text-[#FFB800]">{c.eyebrow}</p>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-white">{c.title}</h1>
        <p className="text-sm sm:text-base text-zinc-400">{c.subtitle}</p>
        {!user && (
          <div className="pt-2">
            <button
              onClick={() => setAuthModal("register")}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#FFB800] to-[#FF8A00] px-5 py-2.5 text-sm font-bold text-black hover:brightness-110 cursor-pointer"
            >
              {c.registerBtn}
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>

      {/* Illustrated Numbered Steps */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {c.steps.map((s, idx) => {
          const Icon = STEP_ICONS[idx] || Server;
          return (
            <div
              key={s.title}
              className="relative flex flex-col rounded-2xl border border-white/10 bg-[#18181B] p-6 space-y-3 hover:border-[#FFB800]/40 transition"
            >
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#FFB800]/15 text-[#FFB800]">
                <Icon className="h-6 w-6" />
              </div>
              <h2 className="text-lg font-bold text-white">{s.title}</h2>
              <p className="text-sm leading-relaxed text-zinc-400">{s.desc}</p>
            </div>
          );
        })}
      </div>

      {/* System Requirements */}
      <section className="space-y-4">
        <h2 className="flex items-center gap-2 text-2xl font-bold text-white">
          <Cpu className="h-6 w-6 text-[#FFB800]" />
          {c.reqTitle}
        </h2>
        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-white/10 bg-[#18181B] p-6 space-y-3">
            <h3 className="text-base font-bold text-zinc-200">{c.minTitle}</h3>
            <ul className="space-y-2 text-sm text-zinc-400">
              {c.min.map((item) => (
                <li key={item} className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-zinc-500" />
                  {item}
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-2xl border border-[#FFB800]/40 bg-[#18181B] p-6 space-y-3">
            <h3 className="text-base font-bold text-[#FFB800]">{c.recTitle}</h3>
            <ul className="space-y-2 text-sm text-zinc-300">
              {c.rec.map((item) => (
                <li key={item} className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[#FFB800]" />
                  {item}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Troubleshooting */}
      <section className="space-y-4">
        <h2 className="flex items-center gap-2 text-2xl font-bold text-white">
          <Wrench className="h-6 w-6 text-[#FFB800]" />
          {c.troubleTitle}
        </h2>
        <div className="grid gap-4 md:grid-cols-3">
          {c.troubles.map((tr) => (
            <div key={tr.q} className="rounded-2xl border border-white/10 bg-[#18181B] p-5 space-y-2">
              <h3 className="text-sm font-bold text-white">{tr.q}</h3>
              <p className="text-xs leading-relaxed text-zinc-400">{tr.a}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Discord CTA */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#5865F2]/30 bg-[#5865F2]/10 p-6">
        <div>
          <h2 className="text-lg font-bold text-white">{c.supportTitle}</h2>
          <p className="text-sm text-zinc-300">{c.supportDesc}</p>
        </div>
        <a
          href={SITE_CONFIG.discordUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 rounded-xl bg-[#5865F2] px-5 py-2.5 text-sm font-bold text-white hover:brightness-110"
        >
          <MessageSquare className="h-4 w-4" />
          {c.supportBtn}
        </a>
      </div>
      <div className="text-center">
        <Link href="/servers" className="text-xs font-semibold text-[#FFB800] hover:underline">
          View Servers →
        </Link>
      </div>
    </div>
  );
}
