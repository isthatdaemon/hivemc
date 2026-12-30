"use client";

import React, { useMemo, useState } from "react";
import { ChevronDown, HelpCircle, Search } from "lucide-react";
import { useApp } from "@/context/AppContext";

interface FaqEntry {
  id: string;
  cat: "account" | "launcher" | "performance" | "store" | "support";
  qEn: string;
  qKa: string;
  aEn: string;
  aKa: string;
}

const FAQ_CATEGORIES: Array<{ key: string; en: string; ka: string }> = [
  { key: "all", en: "All", ka: "ყველა" },
  { key: "account", en: "Account & Security", ka: "ანგარიში" },
  { key: "launcher", en: "Launcher & Modpacks", ka: "ლაუნჩერი და მოდები" },
  { key: "performance", en: "Performance & Errors", ka: "წარმადობა და შეცდომები" },
  { key: "store", en: "Store, Ranks & Billing", ka: "მაღაზია და რანგები" },
  { key: "support", en: "Appeals & Maintenance", ka: "მხარდაჭერა და განახლებები" },
];

const FAQ_ITEMS: FaqEntry[] = [
  {
    id: "reg", cat: "account",
    qEn: "How do I register an account?",
    qKa: "როგორ დავრეგისტრირდე საიტზე?",
    aEn: "Click Account in the top navigation bar, switch to Register, choose your Minecraft nickname (3–16 characters), enter your email, create a strong password, and accept the server rules.",
    aKa: "დააჭირეთ ღილაკს ანგარიში ზედა მენიუში, აირჩიეთ რეგისტრაცია, შეიყვანეთ Minecraft ნიკი (3–16 სიმბოლო), ელფოსტა, ძლიერი პაროლი და დაეთანხმეთ წესებს.",
  },
  {
    id: "skins", cat: "account",
    qEn: "How do I change my skin or cape?",
    qKa: "როგორ შევცვალო სკინი ან მოსასხამი?",
    aEn: "Open your Player Dashboard → Skins or Capes. Upload a valid 64×64 (or legacy 64×32) PNG skin or a 64×32 PNG cape under 1 MB. Updates apply immediately across the website and launcher.",
    aKa: "გახსენით პირადი კაბინეტი → სკინები ან მოსასხამები. ატვირთეთ PNG ფაილი (64×64 ან 64×32, მაქს. 1 მბ). ცვლილება მყისიერად აისახება საიტზე და ლაუნჩერში.",
  },
  {
    id: "nick", cat: "account",
    qEn: "Can I change my Minecraft nickname?",
    qKa: "შემიძლია შევცვალო Minecraft ნიკი?",
    aEn: "Your permanent UUID stays tied to your account so purchases and ranks are safe. If you need a nickname change for a legitimate reason, contact our staff on Discord.",
    aKa: "თქვენი მუდმივი UUID მიბმულია ანგარიშზე, რათა შენაძენები დაცული იყოს. ნიკის შეცვლის მოთხოვნისთვის დაუკავშირდით ადმინისტრაციას Discord-ში.",
  },
  {
    id: "recover", cat: "account",
    qEn: "I forgot my password. How do I recover my account?",
    qKa: "დამავიწყდა პაროლი — როგორ აღვადგინო ანგარიში?",
    aEn: "Click Forgot Password inside the login modal and enter your registered email. You will receive a secure, expiring reset link — we never send plain passwords over email. Existing launcher sessions are revoked automatically after reset.",
    aKa: "შესვლის ფანჯარაში დააჭირეთ პაროლის აღდგენას და შეიყვანეთ ელფოსტა. მიიღებთ უსაფრთხო, დროებით ბმულს. პაროლის შეცვლის შემდეგ ძველი სესიები ავტომატურად უქმდება.",
  },
  {
    id: "launcher", cat: "launcher",
    qEn: "How do I install and update the Hive Modded MC Launcher?",
    qKa: "როგორ დავაინსტალირო და განვაახლო ლაუნჩერი?",
    aEn: "Visit the How to Play page, download HiveModdedMC-Launcher.exe, sign in with your website account, and select a server. The launcher auto-updates itself and modpack files whenever you hit Play.",
    aKa: "გადადით ინსტრუქციის გვერდზე, გადმოწერეთ HiveModdedMC-Launcher.exe, შედით საიტის ანგარიშით და აირჩიეთ სერვერი. ლაუნჩერი ავტომატურად ანახლებს ფაილებს.",
  },
  {
    id: "mc-req", cat: "launcher",
    qEn: "Do I need a separate Minecraft installation or paid Mojang license?",
    qKa: "მჭირდება თუ არა ცალკე Minecraft-ის ინსტალაცია?",
    aEn: "No. Our custom launcher manages the required Minecraft version, modloader (NeoForge/Fabric), Java runtime, and mods cleanly inside its own isolated directory.",
    aKa: "არა. ჩვენი ლაუნჩერი თავად მართავს საჭირო Minecraft ვერსიას, მოდლოადერს, Java-ს და მოდებს იზოლირებულ საქაღალდეში.",
  },
  {
    id: "modpacks", cat: "launcher",
    qEn: "How are modpacks installed and updated?",
    qKa: "როგორ ინსტალირდება მოდპაკები?",
    aEn: "Select your desired server inside the launcher and click Play. Required mods, configs, and checksums are downloaded and verified automatically.",
    aKa: "აირჩიეთ სასურველი სერვერი ლაუნჩერში და დააჭირეთ თამაშს. საჭირო მოდები და კონფიგურაციები ავტომატურად ჩამოიტვირთება.",
  },
  {
    id: "ram", cat: "launcher",
    qEn: "How much RAM should I allocate?",
    qKa: "რამდენი RAM უნდა გამოვყო თამაშს?",
    aEn: "Allocate 6 GB for standard modpacks and 8 GB for heavy tech/RPG packs if your PC has 16 GB+ total RAM. Avoid allocating more than 10 GB, which can worsen Java garbage collection pauses.",
    aKa: "სტანდარტული მოდპაკებისთვის გამოყავით 6 GB, ხოლო მძიმე მოდპაკებისთვის 8 GB (თუ გაქვთ 16 GB+ RAM). არ გამოყოთ 10 GB-ზე მეტი.",
  },
  {
    id: "java", cat: "launcher",
    qEn: "Which Java version is required?",
    qKa: "Java-ს რომელი ვერსიაა საჭირო?",
    aEn: "Minecraft 1.21.1+ requires Java 21 (64-bit). The Hive Modded MC Launcher bundles the exact runtime automatically, so you do not need to install Java manually.",
    aKa: "Minecraft 1.21.1+ საჭიროებს Java 21-ს (64-bit). ლაუნჩერი თავად აყენებს საჭირო ვერსიას.",
  },
  {
    id: "fps", cat: "performance",
    qEn: "How can I optimize FPS and reduce stuttering?",
    qKa: "როგორ გავზარდო FPS და შევამცირო ფრიზები?",
    aEn: "Lower render distance to 8–10 chunks, disable heavy shaders, turn off VSync if experiencing input lag, close background browser tabs, and ensure Minecraft runs on your dedicated GPU.",
    aKa: "დაწიეთ render distance 8–10 ჩანკზე, გამორთეთ მძიმე შეიდერები, დახურეთ ფონური პროგრამები და დარწმუნდით, რომ თამაში მუშაობს ძირითად ვიდეობარათზე.",
  },
  {
    id: "connect", cat: "performance",
    qEn: "I cannot connect to the server (timed out / refused).",
    qKa: "ვერ ვუკავშირდები სერვერს (Timed out).",
    aEn: "Check the Servers page to verify the server is Online and not under Maintenance. Confirm your firewall/antivirus allows Java, restart the launcher, and try again.",
    aKa: "შეამოწმეთ სერვერების გვერდი — დარწმუნდით, რომ სერვერი ონლაინშია. შეამოწმეთ Firewall/ანტივირუსი და გადატვირთეთ ლაუნჩერი.",
  },
  {
    id: "crash", cat: "performance",
    qEn: "The launcher crashed or failed to start. What should I do?",
    qKa: "ლაუნჩერი გაითიშა ან შეცდომას აჩვენებს — რა გავაკეთო?",
    aEn: "Check your allocated RAM, remove any manually added mods, verify your GPU drivers are up to date, and share the latest crash report in our Discord support channel.",
    aKa: "შეამოწმეთ გამოყოფილი RAM, წაშალეთ ხელით დამატებული მოდები, განაახლეთ GPU დრაივერები და გაგვიზიარეთ crash-report Discord-ში.",
  },
  {
    id: "coins", cat: "store",
    qEn: "What are Hive Coins (HC) and how do payments work?",
    qKa: "რა არის Hive Coins (HC) და როგორ ხდება გადახდა?",
    aEn: "Hive Coins (HC) are our virtual store currency (1 ₾ = 100 HC). All purchases deduct HC atomically via Supabase and automatically queue in-game delivery.",
    aKa: "Hive Coins (HC) არის მაღაზიის ვირტუალური ვალუტა (1 ₾ = 100 HC). შეძენისას HC იჭრება ავტომატურად და ნივთი იგზავნება თამაშში.",
  },
  {
    id: "ranks", cat: "store",
    qEn: "What is the difference between Monthly and Lifetime ranks?",
    qKa: "რა განსხვავებაა თვიურ და სამუდამო რანგებს შორის?",
    aEn: "Monthly ranks remain active for 30 days from purchase. Lifetime ranks never expire and stay tied to your permanent player UUID.",
    aKa: "თვიური რანგები მოქმედებს 30 დღის განმავლობაში. სამუდამო რანგები არასდროს იწურება და მიბმულია თქვენს UUID-ზე.",
  },
  {
    id: "delivery", cat: "store",
    qEn: "How fast are store purchases delivered?",
    qKa: "რამდენ ხანში მიეწოდება ნაყიდი პროდუქტი?",
    aEn: "If you are online, purchases typically deliver within seconds. If you are offline, they remain safely queued and deliver automatically the moment you join.",
    aKa: "თუ თამაშში ხართ, ნივთი რამდენიმე წამში მიეწოდება. თუ ოფლაინ ხართ — ავტომატურად მოგეცემათ შემოსვლისთანავე.",
  },
  {
    id: "missing", cat: "store",
    qEn: "My purchased item did not arrive in-game.",
    qKa: "ნაყიდი ნივთი თამაშში არ გამოჩნდა.",
    aEn: "Confirm you are on the correct Minecraft server with space in your inventory, wait 1–2 minutes, and check your Dashboard → Purchases. If still missing, open a ticket on Discord with your order ID.",
    aKa: "დარწმუნდით, რომ სწორ სერვერზე ხართ და ინვენტარში გაქვთ ადგილი. შეამოწმეთ კაბინეტი → შესყიდვები, ხოლო პრობლემის შემთხვევაში მოგვწერეთ Discord-ში.",
  },
  {
    id: "refunds", cat: "store",
    qEn: "What is your refund policy?",
    qKa: "რა არის თანხის დაბრუნების პოლიტიკა?",
    aEn: "Delivered digital goods and spent Hive Coins are generally non-refundable, except for duplicate billing or unresolvable delivery errors. See our full Refund Policy page for details.",
    aKa: "მიწოდებული ციფრული პროდუქტები ზოგადად არ ბრუნდება, გარდა ორმაგი გადახდისა ან ტექნიკური ხარვეზისა. იხილეთ სრული დაბრუნების პოლიტიკა.",
  },
  {
    id: "appeals", cat: "support",
    qEn: "How do I appeal a ban, mute, or punishment?",
    qKa: "როგორ გავასაჩივრო ბანი ან მუტი?",
    aEn: "Join our official Discord server and submit an appeal with your username, punishment date, and a calm explanation.",
    aKa: "შემოუერთდით ჩვენს ოფიციალურ Discord-ს და გაგზავნეთ აპელაცია ნიკით, თარიღითა და განმარტებით.",
  },
  {
    id: "discord", cat: "support",
    qEn: "How do I get live support or report a bug?",
    qKa: "როგორ დავუკავშირდე მხარდაჭერას ან შევატყობინო ბაგის შესახებ?",
    aEn: "Use the Discord button in the bottom-right corner of the website to join our official community for live staff help and bug reports.",
    aKa: "გამოიყენეთ Discord-ის ღილაკი ქვედა მარჯვენა კუთხეში სწრაფი დახმარებისა და ბაგების შესატყობინებლად.",
  },
  {
    id: "maint", cat: "support",
    qEn: "How are server maintenance and modpack updates announced?",
    qKa: "სად ქვეყნდება ინფორმაცია განახლებებზე და ტექ. სამუშაოებზე?",
    aEn: "Scheduled restarts, patches, and maintenance windows are posted on our News page and announced immediately in Discord.",
    aKa: "ყველა განახლება და ტექნიკური სამუშაო ქვეყნდება სიახლეების გვერდზე და Discord-ში.",
  },
];

export default function FaqPage() {
  const { locale, discordUrl } = useApp();
  const [cat, setCat] = useState("all");
  const [query, setQuery] = useState("");
  const [openId, setOpenId] = useState<string | null>("reg");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return FAQ_ITEMS.filter((item) => {
      if (cat !== "all" && item.cat !== cat) return false;
      if (!q) return true;
      return (
        item.qEn.toLowerCase().includes(q) ||
        item.qKa.toLowerCase().includes(q) ||
        item.aEn.toLowerCase().includes(q) ||
        item.aKa.toLowerCase().includes(q)
      );
    });
  }, [cat, query]);

  return (
    <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6 space-y-8">
      <div>
        <p className="text-xs font-bold tracking-widest text-[#FFB800] uppercase flex items-center gap-1.5">
          <HelpCircle className="h-3.5 w-3.5" />
          FAQ
        </p>
        <h1 className="mt-2 text-4xl font-extrabold text-white">
          {locale === "ka" ? "ხშირად დასმული კითხვები" : "Frequently Asked Questions"}
        </h1>
        <p className="mt-2 text-zinc-400">
          {locale === "ka"
            ? "ყველა მნიშვნელოვანი პასუხი ანგარიშზე, ლაუნჩერზე, წარმადობაზე და მაღაზიაზე."
            : "Detailed answers covering accounts, launcher setup, performance, billing, delivery, and support."}
        </p>
      </div>

      <div className="relative">
        <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={locale === "ka" ? "მოძებნე კითხვა..." : "Search questions & answers..."}
          className="w-full rounded-xl border border-white/10 bg-[#18181B] py-3 pl-10 pr-4 text-sm text-white focus:border-[#FFB800] focus:outline-none"
        />
      </div>

      <div className="flex flex-wrap gap-2">
        {FAQ_CATEGORIES.map((c) => (
          <button
            key={c.key}
            onClick={() => setCat(c.key)}
            className={`rounded-xl px-3.5 py-2 text-xs font-semibold cursor-pointer ${
              cat === c.key
                ? "bg-[#FFB800] text-black"
                : "border border-white/10 bg-[#18181B] text-zinc-300 hover:text-white"
            }`}
          >
            {locale === "ka" ? c.ka : c.en}
          </button>
        ))}
      </div>

      <div className="space-y-3">
        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-white/10 bg-[#18181B] p-10 text-center text-sm text-zinc-400">
            {locale === "ka" ? "კითხვა ვერ მოიძებნა." : "No matching questions found."}
          </div>
        ) : (
          filtered.map((item) => {
            const isOpen = openId === item.id;
            return (
              <div key={item.id} className="overflow-hidden rounded-2xl border border-white/10 bg-[#18181B]">
                <button
                  onClick={() => setOpenId(isOpen ? null : item.id)}
                  className="flex w-full items-center justify-between gap-4 p-5 text-left hover:bg-white/[0.02] cursor-pointer"
                >
                  <span className="font-bold text-white text-sm sm:text-base">
                    {locale === "ka" ? item.qKa : item.qEn}
                  </span>
                  <ChevronDown
                    className={`h-5 w-5 shrink-0 text-[#FFB800] transition-transform ${isOpen ? "rotate-180" : ""}`}
                  />
                </button>
                {isOpen && (
                  <div className="border-t border-white/10 px-5 py-4 text-sm leading-relaxed text-zinc-300">
                    {locale === "ka" ? item.aKa : item.aEn}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      <div className="rounded-2xl border border-[#5865F2]/30 bg-[#18181B] p-6 text-center space-y-2">
        <p className="text-sm text-zinc-300">
          {locale === "ka" ? "ვერ იპოვეთ პასუხი? შემოუერთდით ჩვენს Discord-ს!" : "Still need help? Join our official Discord community."}
        </p>
        <a
          href={discordUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center justify-center rounded-xl bg-[#5865F2] px-5 py-2.5 text-xs font-bold text-white hover:brightness-110"
        >
          {locale === "ka" ? "Discord-ში შესვლა" : "Join Discord"}
        </a>
      </div>
    </div>
  );
}
