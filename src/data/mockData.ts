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
  discordUrl: "https://discord.gg/hivemodded",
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
    tag: { ka: "ინჟინერია & ავტომატიზაცია", en: "Engineering & Automation", ru: "Инженерия и автоматизация" },
    description: {
      ka: "მძლავრი ინდუსტრიული მოდპაკი Create, Applied Energistics 2, Mekanism და Thermal Series მოდებით.",
      en: "Powerful industrial modpack featuring Create, Applied Energistics 2, Mekanism, and Thermal Series.",
      ru: "Мощный индустриальный модпак с Create, Applied Energistics 2, Mekanism и Thermal Series.",
    },
    longDescription: {
      ka: "აშენე გიგანტური თაფლის გადამამუშავებელი ქარხნები, დააკავშირე ავტომატური მატარებლები და შექმენი საკუთარი ენერგოსისტემა სრულად ბალანსირებულ ეკონომიკაში.",
      en: "Build giant honey refineries, connect automated train networks, and engineer your own power grid inside a balanced player economy.",
      ru: "Стройте гигантские заводы, подключайте поезда и создавайте собственную энергосеть в сбалансированной экономике.",
    },
    mods: ["Create", "Applied Energistics 2", "Mekanism", "Thermal Expansion", "Immersive Engineering", "FTB Chunks", "Productive Bees", "Sophisticated Backpacks"],
    minRam: "6 GB",
    recRam: "8 GB",
    cpu: "Intel i5-9400 / Ryzen 5 3600",
    installSteps: [
      { ka: "ჩამოტვირთე ოფიციალური Hive Modded MC ლაუნჩერი", en: "Download the official Hive Modded MC Launcher", ru: "Скачайте официальный лаунчер Hive Modded MC" },
      { ka: "აირჩიე პროფილი «Hive Tech & Create»", en: "Select the «Hive Tech & Create» profile", ru: "Выберите профиль «Hive Tech & Create»" },
      { ka: "დააყენე 6-8 GB ოპერატიული მეხსიერება", en: "Allocate 6-8 GB of RAM", ru: "Выделите 6-8 ГБ оперативной памяти" },
      { ka: "დააჭირე თამაშს და შეუერთდი სერვერს ლაუნჩერიდან!", en: "Click Play and connect directly via the launcher!", ru: "Нажмите Играть и подключитесь через лаунчер!" },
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
    tag: { ka: "მაგია & თავგადასავალი", en: "Magic & Adventure", ru: "Магия и приключения" },
    description: {
      ka: "ჯადოსნური განზომილებები, 50+ ბოსი, Ars Nouveau, Twilight Forest და უნიკალური კვესტები.",
      en: "Magical dimensions, 50+ bosses, Ars Nouveau, Twilight Forest, and custom questlines.",
      ru: "Магические измерения, 50+ боссов, Ars Nouveau, Twilight Forest и уникальные квесты.",
    },
    longDescription: {
      ka: "გაემგზავრე ქარვის კოშკების დასალაშქრად, შექმენი საკუთარი შელოცვები და გაერთიანდი მეგობრებთან რეიდებისთვის.",
      en: "Conquer amber crystal towers, craft custom spells, and team up with friends for weekly dungeon raids.",
      ru: "Покоряйте янтарные башни, создавайте заклинания и объединяйтесь с друзьями для рейдов.",
    },
    mods: ["Ars Nouveau", "Twilight Forest", "Cataclysm", "Iron's Spells", "Better Combat", "The Bumblezone", "Waystones", "Terralith"],
    minRam: "6 GB",
    recRam: "8 GB",
    cpu: "Intel i5-10400 / Ryzen 5 5600",
    installSteps: [
      { ka: "გახსენი ოფიციალური Hive ლაუნჩერი", en: "Open the official Hive Launcher", ru: "Откройте официальный Hive Лаунчер" },
      { ka: "აირჩიე «Amber Realms RPG»", en: "Select «Amber Realms RPG»", ru: "Выберите «Amber Realms RPG»" },
      { ka: "დაელოდე მოდების ავტომატურ ჩატვირთვას", en: "Wait for automatic mod sync", ru: "Дождитесь автозагрузки модов" },
      { ka: "დააჭირე თამაშს და შემოუერთდი ფანტაზიის სამყაროს!", en: "Click Play and enter the fantasy realm!", ru: "Нажмите Играть и войдите в мир фэнтези!" },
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
    tag: { ka: "Skyblock & ფუტკრები", en: "Skyblock & Bees", ru: "Скайблок и пчёлы" },
    description: {
      ka: "დაიწყე მფრინავ თაფლის კუნძულზე, გაამრავლე იშვიათი ფუტკრები და ააშენე ცათა იმპერია.",
      en: "Start on a floating honeycomb island, breed rare bees, and build your sky empire.",
      ru: "Начните на парящем острове из сот, разводите редких пчёл и постройте империю в небе.",
    },
    longDescription: {
      ka: "იდეალურია მშვიდი, მაგრამ სიღრმისეული პროგრესის მოყვარულებისთვის. იშვიათი ფუტკრის სახეობები მოგიტანს რესურსებს და ტოპ ადგილს რეიტინგში.",
      en: "Perfect for players who love cozy yet deep progression. Rare bee species generate resources and boost your island ranking.",
      ru: "Идеально для любителей спокойного и глубокого прогресса. Редкие виды пчёл приносят ресурсы и рейтинг.",
    },
    mods: ["Productive Bees", "Ex Deorum", "Botania", "Simple Storage", "Jade", "AppleSkin", "FTB Quests", "Sodium"],
    minRam: "4 GB",
    recRam: "6 GB",
    cpu: "Intel i3-10100 / Ryzen 3 3100",
    installSteps: [
      { ka: "ჩამოტვირთე ოფიციალური Hive ლაუნჩერი", en: "Download the official Hive Launcher", ru: "Скачайте официальный лаунчер Hive" },
      { ka: "აირჩიე «Royal SkyHive»", en: "Select «Royal SkyHive»", ru: "Выберите «Royal SkyHive»" },
      { ka: "გამოყავი 4-6 GB RAM", en: "Allocate 4-6 GB RAM", ru: "Выделите 4-6 ГБ ОЗУ" },
      { ka: "შემოუერთდი ლაუნჩერიდან და შექმენი კუნძული /is", en: "Connect via the launcher and create your island with /is", ru: "Подключитесь через лаунчер и введите /is" },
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
    description: { ka: "იდეალური დასაწყისი ახალი მოთამაშეებისთვის.", en: "The ideal starter rank for new players.", ru: "Идеальный стартовый ранг для новичков." },
    perks: [
      { ka: "მწვანე [NECTAR] პრეფიქსი ჩატში", en: "Lime [NECTAR] chat prefix", ru: "Салатовый префикс [NECTAR]" },
      { ka: "3 დამატებითი /sethome", en: "3 extra /sethome slots", ru: "3 доп. точки /sethome" },
      { ka: "ყოველდღიური Nectar Kit", en: "Daily Nectar Kit", ru: "Ежедневный кит Nectar" },
      { ka: "წვდომა /hat ბრძანებაზე", en: "Access to /hat command", ru: "Доступ к команде /hat" },
    ],
  },
  {
    id: "pollen",
    name: "POLLEN",
    color: "#EAB308",
    badgeBg: "rgba(234,179,8,0.14)",
    priceHC: 1000,
    priceGEL: 10,
    description: { ka: "მეტი კომფორტი და სწრაფი განვითარება.", en: "More comfort and faster progression.", ru: "Больше комфорта и быстрый прогресс." },
    perks: [
      { ka: "ყველაფერი NECTAR რანგიდან", en: "Everything in NECTAR", ru: "Всё из ранга NECTAR" },
      { ka: "5 /sethome და +20 FTB Chunk", en: "5 /sethome & +20 FTB Chunks", ru: "5 /sethome и +20 FTB чанков" },
      { ka: "წვდომა /workbench და /enderchest", en: "Access to /workbench & /enderchest", ru: "Доступ к /workbench и /enderchest" },
      { ka: "1x იშვიათი გასაღები თვეში", en: "1x Rare Crate Key monthly", ru: "1x Редкий ключ в месяц" },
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
    description: { ka: "საზოგადოების ფავორიტი საუკეთესო ბალანსით.", en: "Community favorite with the best value.", ru: "Выбор игроков с лучшим балансом." },
    perks: [
      { ka: "ყველაფერი POLLEN რანგიდან", en: "Everything in POLLEN", ru: "Всё из ранга POLLEN" },
      { ka: "8 /sethome და +40 FTB Chunk", en: "8 /sethome & +40 FTB Chunks", ru: "8 /sethome и +40 FTB чанков" },
      { ka: "ფერადი ჩატი და /nick", en: "Colored chat & /nick", ru: "Цветной чат и /nick" },
      { ka: "ფრენა ლობიში და /feed", en: "Lobby flight & /feed", ru: "Полёт в лобби и /feed" },
      { ka: "2x ეპიკური გასაღები თვეში", en: "2x Epic Crate Keys monthly", ru: "2x Эпических ключа в месяц" },
    ],
  },
  {
    id: "amber",
    name: "AMBER",
    color: "#F59E0B",
    badgeBg: "rgba(245,158,11,0.16)",
    priceHC: 2500,
    priceGEL: 25,
    description: { ka: "ძლიერი ბონუსები მშენებლებისა და ინჟინრებისთვის.", en: "Strong perks for builders and engineers.", ru: "Мощные бонусы для строителей." },
    perks: [
      { ka: "ყველაფერი HONEY რანგიდან", en: "Everything in HONEY", ru: "Всё из ранга HONEY" },
      { ka: "12 /sethome და +75 FTB Chunk", en: "12 /sethome & +75 FTB Chunks", ru: "12 /sethome и +75 FTB чанков" },
      { ka: "პრიორიტეტული შესვლა სავსე სერვერზე", en: "Priority queue access", ru: "Приоритетный вход" },
      { ka: "წვდომა /repair და /heal", en: "Access to /repair & /heal", ru: "Доступ к /repair и /heal" },
      { ka: "უნიკალური Amber ნაწილაკების ეფექტი", en: "Custom Amber particle trail", ru: "Эффект частиц Amber" },
    ],
  },
  {
    id: "royal",
    name: "ROYAL",
    color: "#A855F7",
    badgeBg: "rgba(168,85,247,0.16)",
    priceHC: 4000,
    priceGEL: 40,
    description: { ka: "სამეფო სტატუსი და ელიტური შესაძლებლობები.", en: "Royal status with elite capabilities.", ru: "Королевский статус и элитные привилегии." },
    perks: [
      { ka: "ყველაფერი AMBER რანგიდან", en: "Everything in AMBER", ru: "Всё из ранга AMBER" },
      { ka: "20 /sethome და +120 FTB Chunk", en: "20 /sethome & +120 FTB Chunks", ru: "20 /sethome и +120 FTB чанков" },
      { ka: "სამეფო ფრთების კოსმეტიკა", en: "Royal Wings cosmetic", ru: "Косметика Королевские крылья" },
      { ka: "Keep Inventory სიკვდილისას (1x/დღე)", en: "Keep Inventory token (1x/day)", ru: "Сохранение вещей (1x/день)" },
      { ka: "4x მითიური გასაღები თვეში", en: "4x Mythic Keys monthly", ru: "4x Мифических ключа в месяц" },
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
    description: { ka: "მაქსიმალური ძალაუფლება და VIP სტატუსი ქსელში.", en: "Ultimate network-wide power and VIP status.", ru: "Максимальный статус VIP по всей сети." },
    perks: [
      { ka: "ყველაფერი ROYAL რანგიდან", en: "Everything in ROYAL", ru: "Всё из ранга ROYAL" },
      { ka: "ულიმიტო /sethome & +200 Chunk", en: "Unlimited /sethome & +200 Chunks", ru: "Безлимит /sethome и +200 чанков" },
      { ka: "ექსკლუზიური ოქროსფერი [HIVE+] ტეგი", en: "Exclusive animated [HIVE+] tag", ru: "Эксклюзивный тег [HIVE+]" },
      { ka: "საკუთარი Discord როლი და არხი", en: "VIP Discord role & lounge", ru: "VIP роль и канал в Discord" },
      { ka: "ბეტა წვდომა ახალ მოდპაკებზე", en: "Early beta access to new modpacks", ru: "Бета-доступ к новым модпакам" },
      { ka: "უფასო ნიკის ფერის შეცვლა", en: "Free custom nickname gradient", ru: "Бесплатный градиент ника" },
    ],
  },
];

export const STORE_PRODUCTS: StoreProduct[] = [
  { id: "hc-500", category: "coins", name: { ka: "500 Hive Coins", en: "500 Hive Coins", ru: "500 Hive Coins" }, description: { ka: "სწრაფი შევსება მცირე შესყიდვებისთვის.", en: "Quick top-up for small items.", ru: "Быстрое пополнение баланса." }, priceHC: 500, priceGEL: 5, color: "#FFB800", icon: "coins" },
  { id: "hc-1500", category: "coins", name: { ka: "1,500 Hive Coins (+100 ბონუსი)", en: "1,500 Hive Coins (+100 Bonus)", ru: "1,500 Hive Coins (+100 бонус)" }, description: { ka: "საუკეთესო პაკეტი HONEY რანგისთვის.", en: "Best pack for the HONEY rank.", ru: "Лучший набор для ранга HONEY." }, priceHC: 1500, priceGEL: 15, bonusHC: 100, badge: "+100", color: "#FFB800", icon: "coins" },
  { id: "hc-5000", category: "coins", name: { ka: "5,000 Hive Coins (+500 ბონუსი)", en: "5,000 Hive Coins (+500 Bonus)", ru: "5,000 Hive Coins (+500 бонус)" }, description: { ka: "მაქსიმალური სარგებელი VIP მოთამაშეებისთვის.", en: "Maximum bonus value for VIPs.", ru: "Максимальный бонус для VIP." }, priceHC: 5000, priceGEL: 50, bonusHC: 500, badge: "+500", color: "#FF8A00", icon: "coins" },
  { id: "key-honey", category: "keys", name: { ka: "Honey Crate გასაღები", en: "Honey Crate Key", ru: "Ключ Honey Crate" }, description: { ka: "იშვიათი ინსტრუმენტები და რესურსები.", en: "Unlocks rare tools and resources.", ru: "Открывает редкие инструменты." }, priceHC: 250, priceGEL: 2.5, color: "#F59E0B", icon: "key" },
  { id: "key-royal", category: "keys", name: { ka: "Royal Crate გასაღები (x3)", en: "Royal Crate Key Bundle (x3)", ru: "Набор Royal ключей (x3)" }, description: { ka: "ეპიკური მოდირებული არტეფაქტები.", en: "Chance for epic modded artifacts.", ru: "Шанс на эпические артефакты." }, priceHC: 700, priceGEL: 7, badge: "3x", color: "#A855F7", icon: "key" },
  { id: "cos-wings", category: "cosmetics", name: { ka: "ოქროს ფუტკრის ფრთები", en: "Golden Bee Wings", ru: "Золотые крылья пчелы" }, description: { ka: "ანიმირებული 3D ფრთები ყველა სერვერზე.", en: "Animated 3D wings across all servers.", ru: "Анимированные 3D крылья." }, priceHC: 800, priceGEL: 8, color: "#FFB800", icon: "sparkles" },
  { id: "cos-aura", category: "cosmetics", name: { ka: "ქარვის აურა", en: "Amber Glow Aura", ru: "Янтарная аура" }, description: { ka: "თბილი მოციმციმე ნაწილაკები შენს გარშემო.", en: "Warm floating particles around your hero.", ru: "Тёплые частицы вокруг персонажа." }, priceHC: 450, priceGEL: 4.5, color: "#FF8A00", icon: "wand" },
  { id: "srv-claim", category: "services", name: { ka: "+50 დაცული ჩანკი", en: "+50 Claim Chunks", ru: "+50 приватных чанков" }, description: { ka: "სამუდამოდ გაზარდე შენი ბაზის ტერიტორია.", en: "Permanently expand your base territory.", ru: "Навсегда расширьте вашу базу." }, priceHC: 600, priceGEL: 6, color: "#22C55E", icon: "shield" },
  { id: "srv-nick", category: "services", name: { ka: "ნიკნეიმის შეცვლა", en: "Username Change", ru: "Смена никнейма" }, description: { ka: "შეცვალე ნიკი მთელი პროგრესის შენარჩუნებით.", en: "Change your name keeping all progress.", ru: "Смена ника с сохранением прогресса." }, priceHC: 900, priceGEL: 9, color: "#60A5FA", icon: "crown" },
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
      ru: "Сезон 3: Обновление Золотого Портала!",
    },
    excerpt: {
      ka: "ახალი განზომილება, 12 ბოსი, გაუმჯობესებული Create ქარხნები და გაზრდილი TPS ოპტიმიზაცია.",
      en: "A brand-new dimension, 12 bosses, upgraded Create machines, and major TPS optimizations.",
      ru: "Новое измерение, 12 боссов, улучшенные механизмы Create и оптимизация TPS.",
    },
    content: [
      {
        ka: "მოხარულები ვართ გაცნობოთ, რომ Hive Modded MC-ის მესამე სეზონი ოფიციალურად გაიხსნა! მთავარი სიახლეა ოქროს პორტალი, რომელიც გაძლევთ წვდომას სრულიად ახალ Bumblezone-ის მოდიფიცირებულ განზომილებაზე.",
        en: "We are thrilled to launch Season 3 on Hive Modded MC! The centerpiece is the Golden Portal unlocking our custom-tuned Bumblezone endgame dimension.",
        ru: "Мы рады объявить о запуске 3-го сезона Hive Modded MC! Главное нововведение — Золотой портал в новое измерение.",
      },
      {
        ka: "ასევე დაემატა 12 ახალი რეიდ-ბოსი, განახლდა სერვერის აპარატურა Ryzen 9 9950X პროცესორებზე და გაუმჯობესდა ქართული ლოკალიზაცია ყველა კვესტში.",
        en: "We also added 12 new raid bosses, upgraded server hardware to Ryzen 9 processors, and improved full questline localization.",
        ru: "Добавлены 12 новых боссов, обновлено железо серверов и улучшена локализация квестов.",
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
      ru: "Зимний конкурс построек — приз 5,000 HC!",
    },
    excerpt: {
      ka: "ააშენე საუკეთესო Create ქარხანა ან მყუდრო სახლი და მოიგე Hive Coins და ROYAL რანგი.",
      en: "Build the best Create factory or cozy winter lodge to win Hive Coins and ROYAL rank.",
      ru: "Постройте лучший завод Create или домик и выиграйте Hive Coins и ранг ROYAL.",
    },
    content: [
      {
        ka: "მონაწილეობის მისაღებად ატვირთე შენი ნაშრომის სქრინშოთები ჩვენს Discord არხში #events განყოფილებაში 10 იანვრამდე.",
        en: "To enter, post screenshots of your build in our Discord #events channel before January 10.",
        ru: "Для участия отправьте скриншоты постройки в канал Discord #events до 10 января.",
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
      ru: "Оптимизация серверов успешно завершена",
    },
    excerpt: {
      ka: "გაორმაგდა ჩანკების ჩატვირთვის სიჩქარე და შემცირდა პინგი საქართველოდან 18ms-მდე.",
      en: "Chunk loading speed doubled and latency from Georgia dropped down to 18ms.",
      ru: "Скорость прогрузки чанков удвоена, а пинг снижен до 18ms.",
    },
    content: [
      {
        ka: "განახლების შემდეგ ყველა სერვერი სტაბილურად მუშაობს 20.0 TPS-ზე პიკის საათებშიც კი.",
        en: "Following the upgrade, all three realms hold a locked 20.0 TPS even during peak hours.",
        ru: "После обновления все серверы держат стабильные 20.0 TPS даже в пиковые часы.",
      },
    ],
  },
];

export const RULE_CATEGORIES: RuleCategory[] = [
  {
    id: "general",
    icon: "shield",
    title: { ka: "1. ზოგადი წესები", en: "1. General Rules", ru: "1. Общие правила" },
    rules: [
      { code: "1.1", text: { ka: "პატივი ეცი ყველა მოთამაშეს და ადმინისტრაციას.", en: "Respect all players and staff members.", ru: "Уважайте всех игроков и администрацию." }, punishment: { ka: "გაფრთხილება / Mute", en: "Warning / Mute", ru: "Предупреждение / Мут" } },
      { code: "1.2", text: { ka: "აკრძალულია შეურაცხმყოფელი ნიკნეიმები და სკინები.", en: "Offensive usernames and skins are prohibited.", ru: "Оскорбительные ники и скины запрещены." }, punishment: { ka: "ბანი შეცვლამდე", en: "Ban until changed", ru: "Бан до смены" } },
    ],
  },
  {
    id: "chat",
    icon: "message",
    title: { ka: "2. ჩატის წესები", en: "2. Chat Rules", ru: "2. Правила чата" },
    rules: [
      { code: "2.1", text: { ka: "არ დაასპამო და არ გამოიყენო გადამეტებული CAPS LOCK.", en: "No spamming, flooding, or excessive CAPS.", ru: "Без спама, флуда и чрезмерного CAPS." }, punishment: { ka: "30 წთ Mute", en: "30m Mute", ru: "Мут 30 мин" } },
      { code: "2.2", text: { ka: "სხვა სერვერების რეკლამა მკაცრად აკრძალულია.", en: "Advertising other servers is strictly forbidden.", ru: "Реклама других серверов строго запрещена." }, punishment: { ka: "სამუდამო ბანი", en: "Permanent Ban", ru: "Перманентный бан" } },
    ],
  },
  {
    id: "gameplay",
    icon: "sword",
    title: { ka: "3. გეიმპლეი და ეკონომიკა", en: "3. Gameplay & Economy", ru: "3. Геймплей и экономика" },
    rules: [
      { code: "3.1", text: { ka: "ნუ შექმნი ლაგ-მაშინებს, რომლებიც TPS-ს აგდებენ.", en: "Do not build intentional lag machines.", ru: "Запрещено строить лаг-машины." }, punishment: { ka: "ნაგებობის წაშლა / ბანი", en: "Removal / Ban", ru: "Удаление / Бан" } },
    ],
  },
  {
    id: "grief",
    icon: "home",
    title: { ka: "4. გრიფინგი და ქურდობა", en: "4. Griefing & Stealing", ru: "4. Гриферство и кражи" },
    rules: [
      { code: "4.1", text: { ka: "სხვისი დაცული ტერიტორიის დაზიანება ან ძარცვა აკრძალულია.", en: "Griefing or stealing from claimed areas is forbidden.", ru: "Гриферство и кража на приватах запрещены." }, punishment: { ka: "7-30 დღე ბანი", en: "7-30d Ban", ru: "Бан 7-30 дней" } },
    ],
  },
  {
    id: "cheats",
    icon: "alert",
    title: { ka: "5. ჩითები და ექსპლოიტები", en: "5. Cheating & Exploits", ru: "5. Читы и баги" },
    rules: [
      { code: "5.1", text: { ka: "X-Ray, Fly, Killaura და დიუპ-ბაგები დაუყოვნებლივ ბანით ისჯება.", en: "X-Ray, hacks, and item dupes result in an instant ban.", ru: "Читы, X-Ray и дюпы караются баном." }, punishment: { ka: "სამუდამო ბანი", en: "Permanent Ban", ru: "Перманентный бан" } },
    ],
  },
  {
    id: "punishments",
    icon: "gavel",
    title: { ka: "6. სასჯელები", en: "6. Punishments", ru: "6. Наказания" },
    rules: [
      { code: "6.1", text: { ka: "ბანის გასაჩივრება შესაძლებელია Discord-ის #appeals არხში.", en: "Bans can be appealed via Discord #appeals.", ru: "Апелляция подаётся в Discord #appeals." }, punishment: { ka: "განხილვა 48 სთ-ში", en: "Review within 48h", ru: "Рассмотрение до 48ч" } },
    ],
  },
  {
    id: "admin",
    icon: "crown",
    title: { ka: "7. ადმინისტრაციის პოლიტიკა", en: "7. Administration Policy", ru: "7. Политика администрации" },
    rules: [
      { code: "7.1", text: { ka: "ადმინისტრაცია არასდროს ითხოვს შენს პაროლს.", en: "Staff will never ask for your password.", ru: "Администрация никогда не спросит пароль." }, punishment: { ka: "უსაფრთხოების წესი", en: "Security rule", ru: "Правило безопасности" } },
    ],
  },
];

export const FAQ_ITEMS: FaqItem[] = [
  { id: "f1", category: "start", question: { ka: "როგორ შემოვიდე სერვერზე?", en: "How do I join the server?", ru: "Как зайти на сервер?" }, answer: { ka: "შექმენი ანგარიში საიტზე, გადმოწერე Hive Modded MC ლაუნჩერი, აირჩიე სასურველი სერვერი და დააჭირე თამაშს.", en: "Create an account, download the Hive Modded MC launcher, choose your realm, and click Play.", ru: "Создайте аккаунт, скачайте лаунчер Hive, выберите сервер и нажмите Играть." } },
  { id: "f2", category: "mods", question: { ka: "მოდები ხელით უნდა დავაინსტალირო?", en: "Do I need to install mods manually?", ru: "Нужно ли ставить моды вручную?" }, answer: { ka: "არა! ჩვენი ოფიციალური ლაუნჩერი ყველა მოდს და განახლებას ავტომატურად იწერს.", en: "No! Our official launcher downloads and syncs every mod automatically.", ru: "Нет! Официальный лаунчер загружает все моды автоматически." } },
  { id: "f3", category: "versions", question: { ka: "რომელი Minecraft ვერსიებია მხარდაჭერილი?", en: "Which Minecraft versions are supported?", ru: "Какие версии Minecraft поддерживаются?" }, answer: { ka: "ამჟამად სერვერები მუშაობს 1.21.1 NeoForge და 1.20.4 Fabric ვერსიებზე.", en: "Our servers currently run on 1.21.1 NeoForge and 1.20.4 Fabric.", ru: "Серверы работают на 1.21.1 NeoForge и 1.20.4 Fabric." } },
  { id: "f4", category: "store", question: { ka: "რა არის Hive Coins (HC)?", en: "What are Hive Coins (HC)?", ru: "Что такое Hive Coins (HC)?" }, answer: { ka: "Hive Coins არის სერვერის ვირტუალური ვალუტა. კურსი: 1 ლარი = 100 HC.", en: "Hive Coins are our virtual store currency. Exchange rate: 1 GEL = 100 HC.", ru: "Hive Coins — виртуальная валюта магазина. Курс: 1 лари = 100 HC." } },
  { id: "f5", category: "store", question: { ka: "რანგი სამუდამოა?", en: "Are purchased ranks permanent?", ru: "Рანги выдаются навсегда?" }, answer: { ka: "დიახ! ყველა შეძენილი რანგი მოქმედებს სამუდამოდ და ინარჩუნება სეზონების განახლებისას.", en: "Yes! All ranks are permanent and carry over across seasonal wipes.", ru: "Да! Все ранги действуют навсегда и сохраняются при вайпах." } },
  { id: "f6", category: "tech", question: { ka: "თამაში მიჭედავს, რა ვქნა?", en: "My game is lagging, what should I do?", ru: "Игра лагает, что делать?" }, answer: { ka: "გამოყავი ლაუნჩერში მინიმუმ 6 GB RAM, გამორთე შედერები და დაუკავშირდი მხარდაჭერას Discord-ში.", en: "Allocate at least 6 GB of RAM in the launcher, disable shaders, or ask for help in Discord.", ru: "Выделите минимум 6 ГБ ОЗУ в лаунчере, отключите шейдеры или напишите в Discord." } },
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
