import type {
  ServerInfo,
  RankItem,
  StoreProduct,
  NewsArticle,
  RuleCategory,
  FaqItem,
  UserProfile,
} from "@/types";

export const SITE_CONFIG = {
  name: "Hive Modded MC",
  discordUrl: "https://discord.gg/KJqF4MDw2",
  email: "support@hivemodded.ge",
  hcRate: 100, // 1 GEL = 100 HC
  launcherVersion: "v2.4.1",
  stats: {
    onlinePlayers: 184,
    registeredPlayers: 4820,
    discordMembers: 2430,
    uptime: 99.9,
    modpacks: 3,
  },
};

export const SERVERS: ServerInfo[] = [
  {
    id: "hive-tech",
    name: "Hive Tech & Create",
    modpack: "Hive Industrial 1.21",
    version: "1.21.1 NeoForge",
    status: "online",
    playersOnline: 96,
    playersMax: 150,
    tps: 20.0,
    image: "/images/server-tech.jpg",
    tag: { ka: "ინჟინერია & ავტომატიზაცია", en: "Engineering & Automation" },
    description: {
      ka: "მძლავრი ინდუსტრიული მოდპაკი Create, Applied Energistics 2, Mekanism და Thermal Series მოდებით.",
      en: "Powerful industrial modpack featuring Create, Applied Energistics 2, Mekanism, and Thermal Series.",
    },
    longDescription: {
      ka: "აშენე გიგანტური თაფლის გადამამუშავებელი ქარხნები, დააკავშირე ავტომატური მატარებლები და შექმენი საკუთარი ენერგოსისტემა სრულად ბალანსირებულ ეკონომიკაში.",
      en: "Build giant honey refineries, connect automated train networks, and engineer your own power grid inside a balanced player economy.",
    },
    mods: ["Create", "Applied Energistics 2", "Mekanism", "Thermal Expansion", "Immersive Engineering", "FTB Chunks", "Productive Bees", "Sophisticated Backpacks"],
    minRam: "6 GB",
    recRam: "8 GB",
    cpu: "Intel i5-9400 / Ryzen 5 3600",
    installSteps: [
      { ka: "ჩამოტვირთე ოფიციალური Hive Modded MC ლაუნჩერი", en: "Download the official Hive Modded MC Launcher" },
      { ka: "აირჩიე პროფილი «Hive Tech & Create»", en: "Select the «Hive Tech & Create» profile" },
      { ka: "დააყენე 6-8 GB ოპერატიული მეხსიერება", en: "Allocate 6-8 GB of RAM" },
      { ka: "დააჭირე თამაშს და შეუერთდი სერვერს ლაუნჩერიდან!", en: "Click Play and connect directly via the launcher!" },
    ],
  },
  {
    id: "amber-realms",
    name: "Amber Realms RPG",
    modpack: "Hive Arcane Fantasy",
    version: "1.21.1 NeoForge",
    status: "online",
    playersOnline: 58,
    playersMax: 120,
    tps: 19.9,
    image: "/images/server-rpg.jpg",
    tag: { ka: "მაგია & თავგადასავალი", en: "Magic & Adventure" },
    description: {
      ka: "ჯადოსნური განზომილებები, 50+ ბოსი, Ars Nouveau, Twilight Forest და უნიკალური კვესტები.",
      en: "Magical dimensions, 50+ bosses, Ars Nouveau, Twilight Forest, and custom questlines.",
    },
    longDescription: {
      ka: "გაემგზავრე ქარვის კოშკების დასალაშქრად, შექმენი საკუთარი შელოცვები და გაერთიანდი მეგობრებთან რეიდებისთვის.",
      en: "Conquer amber crystal towers, craft custom spells, and team up with friends for weekly dungeon raids.",
    },
    mods: ["Ars Nouveau", "Twilight Forest", "Cataclysm", "Iron's Spells", "Better Combat", "The Bumblezone", "Waystones", "Terralith"],
    minRam: "6 GB",
    recRam: "8 GB",
    cpu: "Intel i5-10400 / Ryzen 5 5600",
    installSteps: [
      { ka: "გახსენი ოფიციალური Hive ლაუნჩერი", en: "Open the official Hive Launcher" },
      { ka: "აირჩიე «Amber Realms RPG»", en: "Select «Amber Realms RPG»" },
      { ka: "დაელოდე მოდების ავტომატურ ჩატვირთვას", en: "Wait for automatic mod sync" },
      { ka: "დააჭირე თამაშს და შემოუერთდი ფანტაზიის სამყაროს!", en: "Click Play and enter the fantasy realm!" },
    ],
  },
  {
    id: "royal-skyhive",
    name: "Royal SkyHive",
    modpack: "Hive Skyblock Colony",
    version: "1.20.4 Fabric",
    status: "online",
    playersOnline: 30,
    playersMax: 100,
    tps: 20.0,
    image: "/images/server-sky.jpg",
    tag: { ka: "Skyblock & ფუტკრები", en: "Skyblock & Bees" },
    description: {
      ka: "დაიწყე მფრინავ თაფლის კუნძულზე, გაამრავლე იშვიათი ფუტკრები და ააშენე ცათა იმპერია.",
      en: "Start on a floating honeycomb island, breed rare bees, and build your sky empire.",
    },
    longDescription: {
      ka: "იდეალურია მშვიდი, მაგრამ სიღრმისეული პროგრესის მოყვარულებისთვის. იშვიათი ფუტკრის სახეობები მოგიტანს რესურსებს და ტოპ ადგილს რეიტინგში.",
      en: "Perfect for players who love cozy yet deep progression. Rare bee species generate resources and boost your island ranking.",
    },
    mods: ["Productive Bees", "Ex Deorum", "Botania", "Simple Storage", "Jade", "AppleSkin", "FTB Quests", "Sodium"],
    minRam: "4 GB",
    recRam: "6 GB",
    cpu: "Intel i3-10100 / Ryzen 3 3100",
    installSteps: [
      { ka: "ჩამოტვირთე ოფიციალური Hive ლაუნჩერი", en: "Download the official Hive Launcher" },
      { ka: "აირჩიე «Royal SkyHive»", en: "Select «Royal SkyHive»" },
      { ka: "გამოყავი 4-6 GB RAM", en: "Allocate 4-6 GB RAM" },
      { ka: "შემოუერთდი ლაუნჩერიდან და შექმენი კუნძული /is", en: "Connect via the launcher and create your island with /is" },
    ],
  },
];

export const RANKS: RankItem[] = [
  {
    id: "nectar",
    name: "NECTAR",
    color: "#84CC16",
    badgeBg: "rgba(132,204,22,0.14)",
    priceHC: 500,
    priceGEL: 5,
    description: { ka: "იდეალური დასაწყისი ახალი მოთამაშეებისთვის.", en: "The ideal starter rank for new players." },
    perks: [
      { ka: "მწვანე [NECTAR] პრეფიქსი ჩატში", en: "Lime [NECTAR] chat prefix" },
      { ka: "3 დამატებითი /sethome", en: "3 extra /sethome slots" },
      { ka: "ყოველდღიური Nectar Kit", en: "Daily Nectar Kit" },
      { ka: "წვდომა /hat ბრძანებაზე", en: "Access to /hat command" },
    ],
  },
  {
    id: "pollen",
    name: "POLLEN",
    color: "#EAB308",
    badgeBg: "rgba(234,179,8,0.14)",
    priceHC: 1000,
    priceGEL: 10,
    description: { ka: "მეტი კომფორტი და სწრაფი განვითარება.", en: "More comfort and faster progression." },
    perks: [
      { ka: "ყველაფერი NECTAR რანგიდან", en: "Everything in NECTAR" },
      { ka: "5 /sethome და +20 FTB Chunk", en: "5 /sethome & +20 FTB Chunks" },
      { ka: "წვდომა /workbench და /enderchest", en: "Access to /workbench & /enderchest" },
      { ka: "1x იშვიათი გასაღები თვეში", en: "1x Rare Crate Key monthly" },
    ],
  },
  {
    id: "honey",
    name: "HONEY",
    color: "#FF8A00",
    badgeBg: "rgba(255,138,0,0.16)",
    priceHC: 1500,
    priceGEL: 15,
    popular: true,
    description: { ka: "საზოგადოების ფავორიტი საუკეთესო ბალანსით.", en: "Community favorite with the best value." },
    perks: [
      { ka: "ყველაფერი POLLEN რანგიდან", en: "Everything in POLLEN" },
      { ka: "8 /sethome და +40 FTB Chunk", en: "8 /sethome & +40 FTB Chunks" },
      { ka: "ფერადი ჩატი და /nick", en: "Colored chat & /nick" },
      { ka: "ფრენა ლობიში და /feed", en: "Lobby flight & /feed" },
      { ka: "2x ეპიკური გასაღები თვეში", en: "2x Epic Crate Keys monthly" },
    ],
  },
  {
    id: "amber",
    name: "AMBER",
    color: "#F59E0B",
    badgeBg: "rgba(245,158,11,0.16)",
    priceHC: 2500,
    priceGEL: 25,
    description: { ka: "ძლიერი ბონუსები მშენებლებისა და ინჟინრებისთვის.", en: "Strong perks for builders and engineers." },
    perks: [
      { ka: "ყველაფერი HONEY რანგიდან", en: "Everything in HONEY" },
      { ka: "12 /sethome და +75 FTB Chunk", en: "12 /sethome & +75 FTB Chunks" },
      { ka: "პრიორიტეტული შესვლა სავსე სერვერზე", en: "Priority queue access" },
      { ka: "წვდომა /repair და /heal", en: "Access to /repair & /heal" },
      { ka: "უნიკალური Amber ნაწილაკების ეფექტი", en: "Custom Amber particle trail" },
    ],
  },
  {
    id: "royal",
    name: "ROYAL",
    color: "#A855F7",
    badgeBg: "rgba(168,85,247,0.16)",
    priceHC: 4000,
    priceGEL: 40,
    description: { ka: "სამეფო სტატუსი და ელიტური შესაძლებლობები.", en: "Royal status with elite capabilities." },
    perks: [
      { ka: "ყველაფერი AMBER რანგიდან", en: "Everything in AMBER" },
      { ka: "20 /sethome და +120 FTB Chunk", en: "20 /sethome & +120 FTB Chunks" },
      { ka: "სამეფო ფრთების კოსმეტიკა", en: "Royal Wings cosmetic" },
      { ka: "Keep Inventory სიკვდილისას (1x/დღე)", en: "Keep Inventory token (1x/day)" },
      { ka: "4x მითიური გასაღები თვეში", en: "4x Mythic Keys monthly" },
    ],
  },
  {
    id: "hive_plus",
    name: "HIVE+",
    color: "#FFB800",
    badgeBg: "rgba(255,184,0,0.20)",
    priceHC: 6000,
    priceGEL: 60,
    topTier: true,
    description: { ka: "მაქსიმალური ძალაუფლება და VIP სტატუსი ქსელში.", en: "Ultimate network-wide power and VIP status." },
    perks: [
      { ka: "ყველაფერი ROYAL რანგიდან", en: "Everything in ROYAL" },
      { ka: "ულიმიტო /sethome & +200 Chunk", en: "Unlimited /sethome & +200 Chunks" },
      { ka: "ექსკლუზიური ოქროსფერი [HIVE+] ტეგი", en: "Exclusive animated [HIVE+] tag" },
      { ka: "საკუთარი Discord როლი და არხი", en: "VIP Discord role & lounge" },
      { ka: "ბეტა წვდომა ახალ მოდპაკებზე", en: "Early beta access to new modpacks" },
      { ka: "უფასო ნიკის ფერის შეცვლა", en: "Free custom nickname gradient" },
    ],
  },
];

export const STORE_PRODUCTS: StoreProduct[] = [
  { id: "hc-500", category: "coins", name: { ka: "500 Hive Coins", en: "500 Hive Coins" }, description: { ka: "სწრაფი შევსება მცირე შესყიდვებისთვის.", en: "Quick top-up for small items." }, priceHC: 500, priceGEL: 5, color: "#FFB800", icon: "coins" },
  { id: "hc-1500", category: "coins", name: { ka: "1,500 Hive Coins (+100 ბონუსი)", en: "1,500 Hive Coins (+100 Bonus)" }, description: { ka: "საუკეთესო პაკეტი HONEY რანგისთვის.", en: "Best pack for the HONEY rank." }, priceHC: 1500, priceGEL: 15, bonusHC: 100, badge: "+100", color: "#FFB800", icon: "coins" },
  { id: "hc-5000", category: "coins", name: { ka: "5,000 Hive Coins (+500 ბონუსი)", en: "5,000 Hive Coins (+500 Bonus)" }, description: { ka: "მაქსიმალური სარგებელი VIP მოთამაშეებისთვის.", en: "Maximum bonus value for VIPs." }, priceHC: 5000, priceGEL: 50, bonusHC: 500, badge: "+500", color: "#FF8A00", icon: "coins" },
  { id: "key-honey", category: "keys", name: { ka: "Honey Crate გასაღები", en: "Honey Crate Key" }, description: { ka: "იშვიათი ინსტრუმენტები და რესურსები.", en: "Unlocks rare tools and resources." }, priceHC: 250, priceGEL: 2.5, color: "#F59E0B", icon: "key" },
  { id: "key-royal", category: "keys", name: { ka: "Royal Crate გასაღები (x3)", en: "Royal Crate Key Bundle (x3)" }, description: { ka: "ეპიკური მოდირებული არტეფაქტები.", en: "Chance for epic modded artifacts." }, priceHC: 700, priceGEL: 7, badge: "3x", color: "#A855F7", icon: "key" },
  { id: "cos-wings", category: "cosmetics", name: { ka: "ოქროს ფუტკრის ფრთები", en: "Golden Bee Wings" }, description: { ka: "ანიმირებული 3D ფრთები ყველა სერვერზე.", en: "Animated 3D wings across all servers." }, priceHC: 800, priceGEL: 8, color: "#FFB800", icon: "sparkles" },
  { id: "cos-aura", category: "cosmetics", name: { ka: "ქარვის აურა", en: "Amber Glow Aura" }, description: { ka: "თბილი მოციმციმე ნაწილაკები შენს გარშემო.", en: "Warm floating particles around your hero." }, priceHC: 450, priceGEL: 4.5, color: "#FF8A00", icon: "wand" },
  { id: "srv-claim", category: "services", name: { ka: "+50 დაცული ჩანკი", en: "+50 Claim Chunks" }, description: { ka: "სამუდამოდ გაზარდე შენი ბაზის ტერიტორია.", en: "Permanently expand your base territory." }, priceHC: 600, priceGEL: 6, color: "#22C55E", icon: "shield" },
  { id: "srv-nick", category: "services", name: { ka: "ნიკნეიმის შეცვლა", en: "Username Change" }, description: { ka: "შეცვალე ნიკი მთელი პროგრესის შენარჩუნებით.", en: "Change your name keeping all progress." }, priceHC: 900, priceGEL: 9, color: "#60A5FA", icon: "crown" },
];

export const NEWS_ARTICLES: NewsArticle[] = [
  {
    slug: "season-3-golden-portal",
    category: "updates",
    date: "2026-12-26",
    author: "HiveAdmin",
    readTime: "4 min",
    image: "/images/news-portal.jpg",
    title: {
      ka: "სეზონი 3: ოქროს პორტალის განახლება!",
      en: "Season 3: The Golden Portal Update!",
    },
    excerpt: {
      ka: "ახალი განზომილება, 12 ბოსი, გაუმჯობესებული Create ქარხნები და გაზრდილი TPS ოპტიმიზაცია.",
      en: "A brand-new dimension, 12 bosses, upgraded Create machines, and major TPS optimizations.",
    },
    content: [
      {
        ka: "მოხარულები ვართ გაცნობოთ, რომ Hive Modded MC-ის მესამე სეზონი ოფიციალურად გაიხსნა! მთავარი სიახლეა ოქროს პორტალი, რომელიც გაძლევთ წვდომას სრულიად ახალ Bumblezone-ის მოდიფიცირებულ განზომილებაზე.",
        en: "We are thrilled to launch Season 3 on Hive Modded MC! The centerpiece is the Golden Portal unlocking our custom-tuned Bumblezone endgame dimension.",
      },
      {
        ka: "ასევე დაემატა 12 ახალი რეიდ-ბოსი, განახლდა სერვერის აპარატურა Ryzen 9 9950X პროცესორებზე და გაუმჯობესდა ქართული ლოკალიზაცია ყველა კვესტში.",
        en: "We also added 12 new raid bosses, upgraded server hardware to Ryzen 9 processors, and improved full questline localization.",
      },
    ],
  },
  {
    slug: "winter-build-contest-2026",
    category: "events",
    date: "2026-12-20",
    author: "BuilderTeam",
    readTime: "3 min",
    image: "/images/server-tech.jpg",
    title: {
      ka: "ზამთრის მშენებლობის კონკურსი — 5,000 HC პრიზი!",
      en: "Winter Build Contest — 5,000 HC Prize Pool!",
    },
    excerpt: {
      ka: "ააშენე საუკეთესო Create ქარხანა ან მყუდრო სახლი და მოიგე Hive Coins და ROYAL რანგი.",
      en: "Build the best Create factory or cozy winter lodge to win Hive Coins and ROYAL rank.",
    },
    content: [
      {
        ka: "მონაწილეობის მისაღებად ატვირთე შენი ნაშრომის სქრინშოთები ჩვენს Discord არხში #events განყოფილებაში 10 იანვრამდე.",
        en: "To enter, post screenshots of your build in our Discord #events channel before January 10.",
      },
    ],
  },
  {
    slug: "scheduled-maintenance-complete",
    category: "maintenance",
    date: "2026-12-14",
    author: "DevOps",
    readTime: "2 min",
    image: "/images/server-rpg.jpg",
    title: {
      ka: "სერვერის ოპტიმიზაცია წარმატებით დასრულდა",
      en: "Server Hardware Upgrade Complete",
    },
    excerpt: {
      ka: "გაორმაგდა ჩანკების ჩატვირთვის სიჩქარე და შემცირდა პინგი საქართველოდან 18ms-მდე.",
      en: "Chunk loading speed doubled and latency from Georgia dropped down to 18ms.",
    },
    content: [
      {
        ka: "განახლების შემდეგ ყველა სერვერი სტაბილურად მუშაობს 20.0 TPS-ზე პიკის საათებშიც კი.",
        en: "Following the upgrade, all three realms hold a locked 20.0 TPS even during peak hours.",
      },
    ],
  },
];

export const RULE_CATEGORIES: RuleCategory[] = [
  {
    id: "general",
    icon: "shield",
    title: { ka: "1. ზოგადი წესები", en: "1. General Rules" },
    rules: [
      { code: "1.1", text: { ka: "პატივი ეცი ყველა მოთამაშეს და ადმინისტრაციას.", en: "Respect all players and staff members." }, punishment: { ka: "გაფრთხილება / Mute", en: "Warning / Mute" } },
      { code: "1.2", text: { ka: "აკრძალულია შეურაცხმყოფელი ნიკნეიმები და სკინები.", en: "Offensive usernames and skins are prohibited." }, punishment: { ka: "ბანი შეცვლამდე", en: "Ban until changed" } },
    ],
  },
  {
    id: "chat",
    icon: "message",
    title: { ka: "2. ჩატის წესები", en: "2. Chat Rules" },
    rules: [
      { code: "2.1", text: { ka: "არ დაასპამო და არ გამოიყენო გადამეტებული CAPS LOCK.", en: "No spamming, flooding, or excessive CAPS." }, punishment: { ka: "30 წთ Mute", en: "30m Mute" } },
      { code: "2.2", text: { ka: "სხვა სერვერების რეკლამა მკაცრად აკრძალულია.", en: "Advertising other servers is strictly forbidden." }, punishment: { ka: "სამუდამო ბანი", en: "Permanent Ban" } },
    ],
  },
  {
    id: "gameplay",
    icon: "sword",
    title: { ka: "3. გეიმპლეი და ეკონომიკა", en: "3. Gameplay & Economy" },
    rules: [
      { code: "3.1", text: { ka: "ნუ შექმნი ლაგ-მაშინებს, რომლებიც TPS-ს აგდებენ.", en: "Do not build intentional lag machines." }, punishment: { ka: "ნაგებობის წაშლა / ბანი", en: "Removal / Ban" } },
    ],
  },
  {
    id: "grief",
    icon: "home",
    title: { ka: "4. გრიფინგი და ქურდობა", en: "4. Griefing & Stealing" },
    rules: [
      { code: "4.1", text: { ka: "სხვისი დაცული ტერიტორიის დაზიანება ან ძარცვა აკრძალულია.", en: "Griefing or stealing from claimed areas is forbidden." }, punishment: { ka: "7-30 დღე ბანი", en: "7-30d Ban" } },
    ],
  },
  {
    id: "cheats",
    icon: "alert",
    title: { ka: "5. ჩითები და ექსპლოიტები", en: "5. Cheating & Exploits" },
    rules: [
      { code: "5.1", text: { ka: "X-Ray, Fly, Killaura და დიუპ-ბაგები დაუყოვნებლივ ბანით ისჯება.", en: "X-Ray, hacks, and item dupes result in an instant ban." }, punishment: { ka: "სამუდამო ბანი", en: "Permanent Ban" } },
    ],
  },
  {
    id: "punishments",
    icon: "gavel",
    title: { ka: "6. სასჯელები", en: "6. Punishments" },
    rules: [
      { code: "6.1", text: { ka: "ბანის გასაჩივრება შესაძლებელია Discord-ის #appeals არხში.", en: "Bans can be appealed via Discord #appeals." }, punishment: { ka: "განხილვა 48 სთ-ში", en: "Review within 48h" } },
    ],
  },
  {
    id: "admin",
    icon: "crown",
    title: { ka: "7. ადმინისტრაციის პოლიტიკა", en: "7. Administration Policy" },
    rules: [
      { code: "7.1", text: { ka: "ადმინისტრაცია არასდროს ითხოვს შენს პაროლს.", en: "Staff will never ask for your password." }, punishment: { ka: "უსაფრთხოების წესი", en: "Security rule" } },
    ],
  },
];

export const FAQ_ITEMS: FaqItem[] = [
  { id: "f1", category: "start", question: { ka: "როგორ შემოვიდე სერვერზე?", en: "How do I join the server?" }, answer: { ka: "შექმენი ანგარიში საიტზე, გადმოწერე Hive Modded MC ლაუნჩერი, აირჩიე სასურველი სერვერი და დააჭირე თამაშს.", en: "Create an account, download the Hive Modded MC launcher, choose your realm, and click Play." } },
  { id: "f2", category: "mods", question: { ka: "მოდები ხელით უნდა დავაინსტალირო?", en: "Do I need to install mods manually?" }, answer: { ka: "არა! ჩვენი ოფიციალური ლაუნჩერი ყველა მოდს და განახლებას ავტომატურად იწერს.", en: "No! Our official launcher downloads and syncs every mod automatically." } },
  { id: "f3", category: "versions", question: { ka: "რომელი Minecraft ვერსიებია მხარდაჭერილი?", en: "Which Minecraft versions are supported?" }, answer: { ka: "ამჟამად სერვერები მუშაობს 1.21.1 NeoForge და 1.20.4 Fabric ვერსიებზე.", en: "Our servers currently run on 1.21.1 NeoForge and 1.20.4 Fabric." } },
  { id: "f4", category: "store", question: { ka: "რა არის Hive Coins (HC)?", en: "What are Hive Coins (HC)?" }, answer: { ka: "Hive Coins არის სერვერის ვირტუალური ვალუტა. კურსი: 1 ლარი = 100 HC.", en: "Hive Coins are our virtual store currency. Exchange rate: 1 GEL = 100 HC." } },
  { id: "f5", category: "store", question: { ka: "რანგი სამუდამოა?", en: "Are purchased ranks permanent?" }, answer: { ka: "დიახ! ყველა შეძენილი რანგი მოქმედებს სამუდამოდ და ინარჩუნება სეზონების განახლებისას.", en: "Yes! All ranks are permanent and carry over across seasonal wipes." } },
  { id: "f6", category: "tech", question: { ka: "თამაში მიჭედავს, რა ვქნა?", en: "My game is lagging, what should I do?" }, answer: { ka: "გამოყავი ლაუნჩერში მინიმუმ 6 GB RAM, გამორთე შედერები და დაუკავშირდი მხარდაჭერას Discord-ში.", en: "Allocate at least 6 GB of RAM in the launcher, disable shaders, or ask for help in Discord." } },
];

export const DEFAULT_USER: UserProfile = {
  username: "HoneyKnight_GE",
  email: "player@hivemodded.ge",
  rank: "HONEY",
  rankColor: "#FF8A00",
  hiveCoins: 2500,
  playtimeHours: 148,
  registeredAt: "2026-04-12",
  purchases: [
    { id: "ORD-1042", item: "HONEY Rank", category: "ranks", amountHC: 1500, date: "2026-11-18", status: "completed" },
    { id: "ORD-1089", item: "Royal Crate Key Bundle (x3)", category: "keys", amountHC: 700, date: "2026-12-09", status: "completed" },
  ],
};
