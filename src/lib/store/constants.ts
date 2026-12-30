export type StoreBadgeKey =
  | "most_popular"
  | "top_tier"
  | "best_value"
  | "recommended"
  | "new"
  | "limited_edition"
  | "special_offer";

export interface StoreBadgeDef {
  key: StoreBadgeKey;
  labelEn: string;
  labelKa: string;
  bg: string;
  text: string;
  border: string;
}

export const STORE_BADGES: StoreBadgeDef[] = [
  { key: "most_popular", labelEn: "Most Popular", labelKa: "ყველაზე პოპულარული", bg: "rgba(255,138,0,0.2)", text: "#FFB800", border: "rgba(255,184,0,0.5)" },
  { key: "top_tier", labelEn: "Top Tier", labelKa: "უმაღლესი რანგი", bg: "rgba(168,85,247,0.2)", text: "#D8B4FE", border: "rgba(168,85,247,0.5)" },
  { key: "best_value", labelEn: "Best Value", labelKa: "საუკეთესო ფასი", bg: "rgba(34,197,94,0.18)", text: "#86EFAC", border: "rgba(34,197,94,0.45)" },
  { key: "recommended", labelEn: "Recommended", labelKa: "რეკომენდებული", bg: "rgba(56,189,248,0.18)", text: "#7DD3FC", border: "rgba(56,189,248,0.45)" },
  { key: "new", labelEn: "New", labelKa: "ახალი", bg: "rgba(236,72,153,0.18)", text: "#F9A8D4", border: "rgba(236,72,153,0.45)" },
  { key: "limited_edition", labelEn: "Limited Edition", labelKa: "ლიმიტირებული", bg: "rgba(239,68,68,0.18)", text: "#FCA5A5", border: "rgba(239,68,68,0.45)" },
  { key: "special_offer", labelEn: "Special Offer", labelKa: "სპეციალური შეთავაზება", bg: "rgba(250,204,21,0.2)", text: "#FEF08A", border: "rgba(250,204,21,0.5)" },
];

export const STORE_BADGE_MAP: Record<string, StoreBadgeDef> = Object.fromEntries(
  STORE_BADGES.map((b) => [b.key, b])
);

export const DEFAULT_STORE_ICONS: Array<{ key: string; label: string; src: string }> = [
  { key: "hive-coins", label: "Hive Coins", src: "/images/store-icons/hive-coins.png" },
  { key: "nectar", label: "NECTAR", src: "/images/store-icons/nectar.png" },
  { key: "pollen", label: "POLLEN", src: "/images/store-icons/pollen.png" },
  { key: "honey", label: "HONEY", src: "/images/store-icons/honey.png" },
  { key: "amber", label: "AMBER", src: "/images/store-icons/amber.png" },
  { key: "royal", label: "ROYAL", src: "/images/store-icons/royal.png" },
  { key: "hive-plus", label: "HIVE+", src: "/images/store-icons/hive-plus.png" },
  { key: "crate-keys", label: "Crate Keys", src: "/images/store-icons/crate-keys.png" },
  { key: "treasure-chests", label: "Treasure Chests", src: "/images/store-icons/treasure-chests.png" },
  { key: "weapons", label: "Weapons", src: "/images/store-icons/weapons.png" },
  { key: "armor", label: "Armor", src: "/images/store-icons/armor.png" },
  { key: "tools", label: "Tools", src: "/images/store-icons/tools.png" },
  { key: "resources", label: "Resources", src: "/images/store-icons/resources.png" },
  { key: "cosmetics", label: "Cosmetics", src: "/images/store-icons/cosmetics.png" },
  { key: "mystery-boxes", label: "Mystery Boxes", src: "/images/store-icons/mystery-boxes.png" },
  { key: "boosters", label: "Boosters", src: "/images/store-icons/boosters.png" },
  { key: "special-items", label: "Special Items", src: "/images/store-icons/special-items.png" },
  { key: "generic-products", label: "Generic Products", src: "/images/store-icons/generic-products.png" },
];

export function resolveProductIconUrl(product: {
  id?: string;
  category?: string;
  rankId?: string | null;
  customIconUrl?: string | null;
  defaultIconKey?: string | null;
  imageUrl?: string | null;
}): string {
  if (product.customIconUrl) return product.customIconUrl;
  if (product.imageUrl && !product.imageUrl.includes("undefined")) return product.imageUrl;
  if (product.defaultIconKey) {
    const match = DEFAULT_STORE_ICONS.find((i) => i.key === product.defaultIconKey);
    if (match) return match.src;
  }
  const key = (product.rankId || product.id || "").toLowerCase();
  if (key.includes("hive_plus") || key.includes("hive+") || key.includes("hive-plus")) return "/images/store-icons/hive-plus.png";
  if (key.includes("nectar")) return "/images/store-icons/nectar.png";
  if (key.includes("pollen")) return "/images/store-icons/pollen.png";
  if (key.includes("honey")) return "/images/store-icons/honey.png";
  if (key.includes("amber")) return "/images/store-icons/amber.png";
  if (key.includes("royal")) return "/images/store-icons/royal.png";
  if (product.category === "coins" || key.includes("coin")) return "/images/store-icons/hive-coins.png";
  if (product.category === "keys" || key.includes("key")) return "/images/store-icons/crate-keys.png";
  if (product.category === "cosmetics") return "/images/store-icons/cosmetics.png";
  if (key.includes("chest")) return "/images/store-icons/treasure-chests.png";
  if (key.includes("mystery")) return "/images/store-icons/mystery-boxes.png";
  if (key.includes("boost")) return "/images/store-icons/boosters.png";
  if (key.includes("sword") || key.includes("weapon")) return "/images/store-icons/weapons.png";
  if (key.includes("armor")) return "/images/store-icons/armor.png";
  if (key.includes("tool") || key.includes("pick")) return "/images/store-icons/tools.png";
  return "/images/store-icons/generic-products.png";
}
