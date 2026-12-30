"use client";

import React, { useMemo, useState } from "react";
import { ChevronDown, Search, Shield, AlertTriangle } from "lucide-react";
import { useApp } from "@/context/AppContext";

interface RuleItem {
  code: string;
  en: string;
  ka: string;
  exampleEn: string;
  exampleKa: string;
  punishmentEn: string;
  punishmentKa: string;
}

interface RuleSection {
  id: string;
  titleEn: string;
  titleKa: string;
  descEn: string;
  descKa: string;
  rules: RuleItem[];
}

const RULE_SECTIONS: RuleSection[] = [
  {
    id: "general",
    titleEn: "1. General Server Rules",
    titleKa: "1. სერვერის ზოგადი წესები",
    descEn: "Core standards every player must follow across the entire Hive Modded MC network.",
    descKa: "ძირითადი წესები, რომელთა დაცვაც სავალდებულოა Hive Modded MC-ის მთელ ქსელში.",
    rules: [
      { code: "1.1", en: "Respect all players and follow staff instructions. Ignorance of rules does not exempt you from punishment.", ka: "პატივი ეცით ყველა მოთამაშეს და დაემორჩილეთ პერსონალის მითითებებს. წესების არცოდნა არ ათავისუფლებს პასუხისმგებლობისგან.", exampleEn: "Refusing to stop disruptive behavior after a staff warning.", exampleKa: "პერსონალის გაფრთხილების შემდეგ არეულობის გაგრძელება.", punishmentEn: "Warning → 1–7d Temp Ban", punishmentKa: "გაფრთხილება → 1–7 დღიანი ბანი" },
      { code: "1.2", en: "No impersonating staff members, developers, or official content creators.", ka: "აკრძალულია ადმინისტრაციის, დეველოპერების ან კონტენტ-კრეატორების განსახიერება.", exampleEn: "Using fake tags or claiming to be an Admin to demand items.", exampleKa: "ყალბი ტეგით ან ადმინის სახელით ნივთების მოთხოვნა.", punishmentEn: "7–30d Temp Ban → Perm Ban", punishmentKa: "7–30 დღიანი ბანი → სამუდამო ბანი" },
    ],
  },
  {
    id: "security",
    titleEn: "2. Account Security & Responsibilities",
    titleKa: "2. ანგარიშის უსაფრთხოება და პასუხისმგებლობა",
    descEn: "You are fully responsible for every action performed from your account.",
    descKa: "თქვენ სრულად აგებთ პასუხს თქვენი ანგარიშიდან შესრულებულ ნებისმიერ ქმედებაზე.",
    rules: [
      { code: "2.1", en: "Do not share passwords, account access, or launcher sessions with anyone.", ka: "არ გაუზიაროთ პაროლი, ანგარიშზე წვდომა ან ლაუნჩერის სესია სხვას.", exampleEn: "Giving a friend your login so they can farm while you are away.", exampleKa: "მეგობრისთვის ანგარიშის გადაცემა სათამაშოდ.", punishmentEn: "No rollback; 14d–Perm Ban if abused", punishmentKa: "ზიანი არ ანაზღაურდება; ბოროტად გამოყენებაზე 14დ–სამუდამო ბანი" },
      { code: "2.2", en: "Selling, trading, or buying accounts for real money or items is strictly forbidden.", ka: "ანგარიშების გაყიდვა, გაცვლა ან შეძენა მკაცრად აკრძალულია.", exampleEn: "Advertising an account sale in Discord or global chat.", exampleKa: "ანგარიშის გაყიდვის განცხადება ჩატში ან Discord-ში.", punishmentEn: "Permanent Ban", punishmentKa: "სამუდამო ბანი" },
    ],
  },
  {
    id: "chat",
    titleEn: "3. Chat & Communication",
    titleKa: "3. ჩატი და კომუნიკაცია",
    descEn: "Keep global chat, voice channels, signs, and item names readable and welcoming.",
    descKa: "შეინარჩუნეთ ჩატი, ხმოვანი არხები, აბრები და ნივთების სახელები სუფთად.",
    rules: [
      { code: "3.1", en: "No spam, excessive caps, flooding, or repeated begging.", ka: "აკრძალულია სპამი, ზედმეტი CAPS, ფლუდი და განმეორებითი მათხოვრობა.", exampleEn: "Sending the same trade message 6 times in 15 seconds.", exampleKa: "ერთი და იგივე შეტყობინების 6-ჯერ გაგზავნა 15 წამში.", punishmentEn: "Warning → 30m–24h Mute", punishmentKa: "გაფრთხილება → 30წთ–24სთ მუტი" },
      { code: "3.2", en: "No unauthorized advertising of competing servers, phishing links, or referral scams.", ka: "აკრძალულია სხვა სერვერების რეკლამა, ფიშინგ ბმულები და თაღლითური ლინკები.", exampleEn: "Posting an invite to another Minecraft server.", exampleKa: "სხვა Minecraft სერვერის მოწვევის ბმულის გაგზავნა.", punishmentEn: "7d Mute → Permanent Ban", punishmentKa: "7დ მუტი → სამუდამო ბანი" },
    ],
  },
  {
    id: "harassment",
    titleEn: "4. Harassment & Inappropriate Behavior",
    titleKa: "4. შევიწროება და შეუფერებელი ქცევა",
    descEn: "Zero tolerance for hate speech, doxxing, threats, or targeted harassment.",
    descKa: "ნულოვანი ტოლერანტობა სიძულვილის ენის, დოქსინგის, მუქარის და შევიწროების მიმართ.",
    rules: [
      { code: "4.1", en: "No slurs, hate speech, discrimination, or real-life threats.", ka: "აკრძალულია შეურაცხყოფა, სიძულვილის ენა, დისკრიმინაცია და მუქარა.", exampleEn: "Insulting players based on nationality, religion, or personal traits.", exampleKa: "მოთამაშის შეურაცხყოფა ეროვნების ან პირადი ნიშნით.", punishmentEn: "3–30d Mute/Ban → Perm Ban", punishmentKa: "3–30დ მუტი/ბანი → სამუდამო ბანი" },
      { code: "4.2", en: "Doxxing or sharing private personal information without consent is strictly prohibited.", ka: "პირადი ინფორმაციის (დოქსინგის) გავრცელება მკაცრად აკრძალულია.", exampleEn: "Posting someone's phone number, address, or private photo.", exampleKa: "სხვისი ტელეფონის, მისამართის ან პირადი ფოტოს გამოქვეყნება.", punishmentEn: "Immediate Permanent Ban", punishmentKa: "დაუყოვნებლივი სამუდამო ბანი" },
    ],
  },
  {
    id: "griefing",
    titleEn: "5. Griefing & Stealing",
    titleKa: "5. გრიფინგი და ქურდობა",
    descEn: "Protect community builds, unclaimed starter bases, and shared areas.",
    descKa: "დაიცავით მოთამაშეების ნაგებობები, საწყისი ბაზები და საერთო სივრცეები.",
    rules: [
      { code: "5.1", en: "Destroying, flooding, blowing up, or defacing player builds (even temporarily unclaimed) is forbidden.", ka: "მოთამაშეების ნაგებობების განადგურება ან დაზიანება აკრძალულია.", exampleEn: "Pouring lava over a neighbor's Create factory.", exampleKa: "მეზობლის ბაზაზე ლავის დაღვრა ან აფეთქება.", punishmentEn: "7–30d Ban + Rollback", punishmentKa: "7–30დ ბანი + აღდგენა" },
      { code: "5.2", en: "Do not steal items from other players' containers or lure bosses to destroy bases.", ka: "აკრძალულია ნივთების მოპარვა ან ბოსების მიყვანა სხვის ბაზასთან.", exampleEn: "Draining chests with pipes from outside a claim border.", exampleKa: "მილებით ნივთების გატანა სხვისი პრივატიდან.", punishmentEn: "3–14d Temp Ban + Return Items", punishmentKa: "3–14დ ბანი + ნივთების დაბრუნება" },
    ],
  },
  {
    id: "pvp",
    titleEn: "6. PvP & Combat",
    titleKa: "6. PvP და ბრძოლა",
    descEn: "Fair combat rules for arenas and contested zones.",
    descKa: "სამართლიანი ბრძოლის წესები არენებზე და სადავო ზონებში.",
    rules: [
      { code: "6.1", en: "No spawn-camping, TP-trapping, or combat logging during active PvP.", ka: "აკრძალულია სპაუნ-კემპინგი, TP-ხაფანგები და ბრძოლიდან გასვლა (combat log).", exampleEn: "Inviting a player with /tpa directly into a lava pit.", exampleKa: "მოთამაშის მოტყუებით ტელეპორტირება ხაფანგში.", punishmentEn: "1–7d Temp Ban", punishmentKa: "1–7დ ბანი" },
    ],
  },
  {
    id: "cheating",
    titleEn: "7. Cheating & Unauthorized Modifications",
    titleKa: "7. ჩიტები და აკრძალული მოდები",
    descEn: "Only mods bundled in the official launcher or approved client optimizations are allowed.",
    descKa: "ნებადართულია მხოლოდ ოფიციალურ ლაუნჩერში არსებული და დადასტურებული მოდები.",
    rules: [
      { code: "7.1", en: "No X-Ray, Fly/Speed hacks, KillAura, Baritone/auto-mining bots, or packet manipulators.", ka: "აკრძალულია X-Ray, ფრენა/სისწრაფე, KillAura, ბოტები და პაკეტის ჩიტები.", exampleEn: "Using an X-Ray resource pack to find diamonds or ancient debris.", exampleKa: "X-Ray რესურსპაკის გამოყენება რესურსების მოსაძებნად.", punishmentEn: "30d–Permanent Ban + Wipe", punishmentKa: "30დ–სამუდამო ბანი + წაშლა" },
    ],
  },
  {
    id: "exploits",
    titleEn: "8. Exploits & Bug Abuse",
    titleKa: "8. ექსპლოიტები და ბაგების ბოროტად გამოყენება",
    descEn: "Report bugs via our official Discord — never exploit them.",
    descKa: "ბაგების აღმოჩენისას შეატყობინეთ Discord-ში — არ გამოიყენოთ ისინი.",
    rules: [
      { code: "8.1", en: "Duplication glitches, economy exploits, and chunk-banning machines must be reported immediately.", ka: "დიუპ ბაგები, ეკონომიკის ექსპლოიტები და ჩანკ-ბან მექანიზმები დაუყოვნებლივ უნდა შეატყობინოთ.", exampleEn: "Duplicating crate keys or modded machines and hiding them.", exampleKa: "გასაღებების ან მოდების ნივთების გამრავლება ბაგით.", punishmentEn: "Permanent Ban + Full Wipe", punishmentKa: "სამუდამო ბანი + სრული წაშლა" },
    ],
  },
  {
    id: "automation",
    titleEn: "9. Modded Machinery & Automation Restrictions",
    titleKa: "9. მოდირებული მექანიზმები და ავტომატიზაცია",
    descEn: "Build smart, efficient factories that respect shared server tick time.",
    descKa: "ააშენეთ ოპტიმიზებული ფაბრიკები, რომლებიც არ ტვირთავენ სერვერს.",
    rules: [
      { code: "9.1", en: "Void excess items safely — never dump thousands of dropped items onto the ground.", ka: "ზედმეტი ნივთები უსაფრთხოდ გაანადგურეთ — არ დაყაროთ მიწაზე.", exampleEn: "Unfiltered quarry overflowing cobblestone entities across chunks.", exampleKa: "გადავსებული ქარიდან ათასობით ნივთის მიწაზე დაყრა.", punishmentEn: "Machine removal + 24h Warning/Ban", punishmentKa: "მექანიზმის წაშლა + გაფრთხილება/ბანი" },
    ],
  },
  {
    id: "performance",
    titleEn: "10. Server Performance & Lag Prevention",
    titleKa: "10. სერვერის წარმადობა და ლაგის პრევენცია",
    descEn: "Help us maintain locked 20 TPS for everyone.",
    descKa: "დაგვეხმარეთ 20 TPS სტაბილურობის შენარჩუნებაში.",
    rules: [
      { code: "10.1", en: "No intentional lag machines, infinite entity farms, or excessive force-loaded chunks.", ka: "აკრძალულია ლაგ-მექანიზმები, უსასრულო მობ-ფერმები და ზედმეტი ჩანკ-ლოადერები.", exampleEn: "Spawning 500+ mobs inside a single 1×1 cell.", exampleKa: "500+ მობის დაგროვება ერთ ბლოკში.", punishmentEn: "Immediate cleanup → 7d Ban", punishmentKa: "დაუყოვნებლივი გასუფთავება → 7დ ბანი" },
    ],
  },
  {
    id: "claims",
    titleEn: "11. Land Claims & Player Protection",
    titleKa: "11. ტერიტორიის პრივატიზაცია და დაცვა",
    descEn: "Claim your base immediately using FTB Chunks.",
    descKa: "დააპრივატეთ თქვენი ბაზა FTB Chunks-ის საშუალებით.",
    rules: [
      { code: "11.1", en: "Maintain at least a 5-chunk buffer from another player's claim unless both agree.", ka: "დაიცავით მინიმუმ 5 ჩანკის დისტანცია სხვა მოთამაშის პრივატიდან.", exampleEn: "Claiming directly around someone else's entrance to block expansion.", exampleKa: "სხვისი ბაზის შესასვლელთან პრივატის დაკავება.", punishmentEn: "Forced unclaim + Warning", punishmentKa: "პრივატის მოხსნა + გაფრთხილება" },
    ],
  },
  {
    id: "economy",
    titleEn: "12. Economy & Trading",
    titleKa: "12. ეკონომიკა და ვაჭრობა",
    descEn: "Fair trading rules keep the market balanced.",
    descKa: "სამართლიანი ვაჭრობის წესები ინარჩუნებს ბაზრის ბალანსს.",
    rules: [
      { code: "12.1", en: "No scamming in player trades or real-money trading (RMT) outside the official Store.", ka: "აკრძალულია თაღლითობა გაცვლებში და რეალურ ფულზე ვაჭრობა მაღაზიის გარეთ.", exampleEn: "Taking payment for an item and disconnecting without delivering.", exampleKa: "თანხის აღება და ნივთის მიწოდების გარეშე გასვლა.", punishmentEn: "7–30d Ban + Refund/Rollback", punishmentKa: "7–30დ ბანი + დაბრუნება" },
    ],
  },
  {
    id: "store",
    titleEn: "13. Store Purchases & Virtual Currency",
    titleKa: "13. მაღაზია და ვირტუალური ვალუტა",
    descEn: "Hive Coins and digital items are governed by our Terms and Refund Policy.",
    descKa: "Hive Coins და ციფრული პროდუქტები რეგულირდება წესებითა და დაბრუნების პოლიტიკით.",
    rules: [
      { code: "13.1", en: "Chargebacks or payment fraud result in immediate account suspension.", ka: "უსაფუძვლო ჩარჯბექი ან გადახდის თაღლითობა იწვევს ანგარიშის დაუყოვნებლივ დაბლოკვას.", exampleEn: "Disputing a delivered rank purchase through your bank.", exampleKa: "მიწოდებული რანგის ბანკში გასაჩივრება.", punishmentEn: "Permanent Ban until resolved", punishmentKa: "სამუდამო ბანი მოგვარებამდე" },
    ],
  },
  {
    id: "appeals",
    titleEn: "14. Punishments & Appeals",
    titleKa: "14. სასჯელები და აპელაციები",
    descEn: "You may appeal any punishment respectfully via our official Discord server.",
    descKa: "შეგიძლიათ გაასაჩივროთ ნებისმიერი სასჯელი ჩვენს ოფიციალურ Discord სერვერზე.",
    rules: [
      { code: "14.1", en: "Ban evasion using alternate accounts doubles the original punishment duration.", ka: "ალტერნატიული ანგარიშით ბანის გვერდის ავლა აორმაგებს სასჯელის ვადას.", exampleEn: "Joining on a new account after receiving a 7-day ban.", exampleKa: "7-დღიანი ბანის დროს ახალი ანგარიშით შემოსვლა.", punishmentEn: "2× Duration → Permanent Ban", punishmentKa: "2× ვადა → სამუდამო ბანი" },
    ],
  },
  {
    id: "staff",
    titleEn: "15. Staff Responsibilities",
    titleKa: "15. ადმინისტრაციის პასუხისმგებლობები",
    descEn: "Staff members are held to strict transparency and fairness standards.",
    descKa: "პერსონალი ვალდებულია დაიცვას გამჭვირვალობისა და სამართლიანობის მაღალი სტანდარტები.",
    rules: [
      { code: "15.1", en: "All administrative actions are permanently logged. Staff must remain impartial and never abuse permissions.", ka: "ყველა ადმინისტრაციული ქმედება ინახება აუდიტ-ლოგში. უფლებამოსილების ბოროტად გამოყენება აკრძალულია.", exampleEn: "Spawning items for friends or issuing punishments without reason.", exampleKa: "მეგობრებისთვის ნივთების მიცემა ან უმიზეზო ბანი.", punishmentEn: "Demotion / Removal", punishmentKa: "ჩამოქვეითება / გათავისუფლება" },
    ],
  },
];

export default function RulesPage() {
  const { locale, discordUrl } = useApp();
  const [query, setQuery] = useState("");
  const [openIds, setOpenIds] = useState<Set<string>>(() => new Set(["general"]));

  const toggle = (id: string) => {
    setOpenIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return RULE_SECTIONS;
    return RULE_SECTIONS.map((s) => ({
      ...s,
      rules: s.rules.filter(
        (r) =>
          r.code.toLowerCase().includes(q) ||
          r.en.toLowerCase().includes(q) ||
          r.ka.toLowerCase().includes(q) ||
          r.punishmentEn.toLowerCase().includes(q) ||
          r.punishmentKa.toLowerCase().includes(q)
      ),
    })).filter(
      (s) =>
        s.rules.length > 0 ||
        s.titleEn.toLowerCase().includes(q) ||
        s.titleKa.toLowerCase().includes(q)
    );
  }, [query]);

  return (
    <div className="mx-auto max-w-5xl px-4 py-14 sm:px-6 space-y-8">
      <div>
        <p className="text-xs font-bold tracking-widest text-[#FFB800] uppercase flex items-center gap-1.5">
          <Shield className="h-3.5 w-3.5" />
          {locale === "ka" ? "წესები" : "SERVER RULES"}
        </p>
        <h1 className="mt-2 text-4xl font-extrabold text-white">
          {locale === "ka" ? "Hive Modded MC სერვერის წესები" : "Hive Modded MC Rules"}
        </h1>
        <p className="mt-2 text-zinc-400">
          {locale === "ka"
            ? "15 კატეგორია მკაფიო განმარტებებით, მაგალითებით და სასჯელის ვადებით."
            : "15 comprehensive categories with clear explanations, practical examples, and punishment durations."}
        </p>
      </div>

      {/* Search + Quick Controls */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={locale === "ka" ? "მოძებნე წესი ან კოდი..." : "Search rules, codes, or consequences..."}
            className="w-full rounded-xl border border-white/10 bg-[#18181B] py-3 pl-10 pr-4 text-sm text-white focus:border-[#FFB800] focus:outline-none"
          />
        </div>
        <button
          onClick={() => setOpenIds(new Set(RULE_SECTIONS.map((s) => s.id)))}
          className="rounded-xl border border-white/10 bg-[#18181B] px-4 py-2.5 text-xs font-semibold text-zinc-200 hover:border-[#FFB800]/50 cursor-pointer"
        >
          {locale === "ka" ? "ყველას გახსნა" : "Expand All"}
        </button>
        <button
          onClick={() => setOpenIds(new Set())}
          className="rounded-xl border border-white/10 bg-[#18181B] px-4 py-2.5 text-xs font-semibold text-zinc-200 hover:border-[#FFB800]/50 cursor-pointer"
        >
          {locale === "ka" ? "ყველას დახურვა" : "Collapse All"}
        </button>
      </div>

      {/* Quick Jump Pills */}
      <div className="flex flex-wrap gap-1.5">
        {RULE_SECTIONS.map((s) => (
          <button
            key={s.id}
            onClick={() => {
              setOpenIds((prev) => new Set(prev).add(s.id));
              document.getElementById(`rule-${s.id}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
            }}
            className="rounded-lg border border-white/10 bg-[#18181B] px-2.5 py-1 text-[11px] font-medium text-zinc-300 hover:border-[#FFB800]/50 hover:text-[#FFB800] cursor-pointer"
          >
            {locale === "ka" ? s.titleKa : s.titleEn}
          </button>
        ))}
      </div>

      {/* Collapsible Rule Sections */}
      <div className="space-y-3">
        {filtered.map((section) => {
          const isOpen = openIds.has(section.id) || query.trim().length > 0;
          return (
            <div
              key={section.id}
              id={`rule-${section.id}`}
              className="overflow-hidden rounded-2xl border border-white/10 bg-[#18181B]"
            >
              <button
                onClick={() => toggle(section.id)}
                className="flex w-full items-center justify-between gap-4 p-5 text-left hover:bg-white/[0.02] cursor-pointer"
              >
                <div>
                  <h2 className="text-lg font-bold text-white">
                    {locale === "ka" ? section.titleKa : section.titleEn}
                  </h2>
                  <p className="mt-0.5 text-xs text-zinc-400">
                    {locale === "ka" ? section.descKa : section.descEn}
                  </p>
                </div>
                <ChevronDown
                  className={`h-5 w-5 shrink-0 text-[#FFB800] transition-transform ${isOpen ? "rotate-180" : ""}`}
                />
              </button>

              {isOpen && (
                <div className="divide-y divide-white/5 border-t border-white/10 px-5 pb-4">
                  {section.rules.map((rule) => (
                    <div key={rule.code} className="py-4 space-y-2">
                      <div className="flex items-start gap-3">
                        <span className="mt-0.5 rounded-lg bg-[#FFB800]/15 px-2 py-0.5 text-xs font-extrabold text-[#FFB800]">
                          {rule.code}
                        </span>
                        <p className="text-sm font-medium text-white leading-relaxed">
                          {locale === "ka" ? rule.ka : rule.en}
                        </p>
                      </div>
                      <div className="pl-12 grid gap-2 sm:grid-cols-2 text-xs">
                        <p className="rounded-lg bg-[#0D0D0F] p-2.5 text-zinc-400">
                          <strong className="text-zinc-200">{locale === "ka" ? "მაგალითი: " : "Example: "}</strong>
                          {locale === "ka" ? rule.exampleKa : rule.exampleEn}
                        </p>
                        <p className="rounded-lg bg-rose-500/10 border border-rose-500/20 p-2.5 text-rose-200 flex items-start gap-1.5">
                          <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5 text-rose-400" />
                          <span>
                            <strong>{locale === "ka" ? "სასჯელი: " : "Consequence: "}</strong>
                            {locale === "ka" ? rule.punishmentKa : rule.punishmentEn}
                          </span>
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="rounded-2xl border border-[#5865F2]/30 bg-[#18181B] p-6 text-center space-y-2">
        <p className="text-sm text-zinc-300">
          {locale === "ka"
            ? "გაქვთ შეკითხვა წესებთან დაკავშირებით ან გსურთ სასჯელის გასაჩივრება?"
            : "Have a question about the rules or need to appeal a punishment?"}
        </p>
        <a
          href={discordUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center justify-center rounded-xl bg-[#5865F2] px-5 py-2.5 text-xs font-bold text-white hover:brightness-110"
        >
          {locale === "ka" ? "Discord მხარდაჭერა" : "Open Discord Support"}
        </a>
      </div>
    </div>
  );
}
