export type Locale = "ka" | "en" | "ru";

export type LocalizedText = {
  ka: string;
  en: string;
  ru: string;
};

export type ServerStatus = "online" | "offline" | "maintenance";

export interface ServerInfo {
  id: string;
  name: string;
  modpack: string;
  version: string;
  status: ServerStatus;
  playersOnline: number;
  playersMax: number;
  tps: number;
  image: string;
  tag: LocalizedText;
  description: LocalizedText;
  longDescription: LocalizedText;
  mods: string[];
  minRam: string;
  recRam: string;
  cpu: string;
  installSteps: LocalizedText[];
}

export type RankId = "nectar" | "pollen" | "honey" | "amber" | "royal" | "hive_plus";

export interface RankItem {
  id: RankId;
  name: string;
  color: string;
  badgeBg: string;
  priceHC: number;
  priceGEL: number;
  popular?: boolean;
  topTier?: boolean;
  description: LocalizedText;
  perks: LocalizedText[];
}

export type StoreCategory = "ranks" | "coins" | "keys" | "cosmetics" | "services";

export interface StoreProduct {
  id: string;
  category: Exclude<StoreCategory, "ranks">;
  name: LocalizedText;
  description: LocalizedText;
  priceHC: number;
  priceGEL: number;
  badge?: string;
  color: string;
  icon: "coins" | "key" | "sparkles" | "shield" | "crown" | "wand" | "wings" | "package";
  bonusHC?: number;
}

export interface PurchaseItemPreview {
  id: string;
  name: string;
  description: string;
  category: StoreCategory;
  priceHC: number;
  priceGEL: number;
  color: string;
  image?: string;
  isTopUp?: boolean;
  bonusHC?: number;
}

export type NewsCategory = "updates" | "announcements" | "events" | "maintenance";

export interface NewsArticle {
  slug: string;
  category: NewsCategory;
  date: string;
  author: string;
  readTime: string;
  image: string;
  title: LocalizedText;
  excerpt: LocalizedText;
  content: LocalizedText[];
}

export interface RuleCategory {
  id: string;
  icon: string;
  title: LocalizedText;
  rules: {
    code: string;
    text: LocalizedText;
    punishment: LocalizedText;
  }[];
}

export interface FaqItem {
  id: string;
  category: string;
  question: LocalizedText;
  answer: LocalizedText;
}

export interface PurchaseRecord {
  id: string;
  item: string;
  category: StoreCategory;
  amountHC: number;
  date: string;
  status: "completed" | "pending";
}


export interface SavedSkinRecord {
  id: string;
  name: string;
  url: string;
  model: "classic" | "slim";
  isActive: boolean;
  date: string;
}

export interface SavedCapeRecord {
  id: string;
  name: string;
  url: string;
  isEquipped: boolean;
  date: string;
}

export type StaffRole = "player" | "support" | "moderator" | "admin" | "founder";

export interface UserProfile {
  role?: StaffRole;
  id?: string;
  playerUuid?: string;
  username: string;
  email: string;
  emailVerified?: boolean;
  accountStatus?: string;
  rank: string;
  rankColor: string;
  hiveCoins: number;
  playtimeHours: number;
  registeredAt: string;
  lastLoginAt?: string | null;
  activeSkinUrl?: string;
  activeSkinModel?: "classic" | "slim";
  activeCapeUrl?: string | null;
  activeCapeId?: string | null;
  skins?: SavedSkinRecord[];
  capes?: SavedCapeRecord[];
  purchases: PurchaseRecord[];
}

export interface ToastMessage {
  id: string;
  type: "success" | "error" | "info";
  text: string;
}
