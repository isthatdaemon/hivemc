export type StaffRole = "player" | "support" | "moderator" | "admin" | "founder";

export const ROLE_HIERARCHY: StaffRole[] = [
  "player",
  "support",
  "moderator",
  "admin",
  "founder",
];

export const ROLE_LEVEL: Record<StaffRole, number> = {
  player: 0,
  support: 1,
  moderator: 2,
  admin: 3,
  founder: 4,
};

export const ROLE_META: Record<StaffRole, { label: string; color: string; badgeBg: string }> = {
  player: { label: "Player", color: "#A1A1AA", badgeBg: "rgba(161,161,170,0.14)" },
  support: { label: "Support", color: "#38BDF8", badgeBg: "rgba(56,189,248,0.14)" },
  moderator: { label: "Moderator", color: "#22C55E", badgeBg: "rgba(34,197,94,0.14)" },
  admin: { label: "Admin", color: "#FF8A00", badgeBg: "rgba(255,138,0,0.16)" },
  founder: { label: "Founder", color: "#FFB800", badgeBg: "rgba(255,184,0,0.18)" },
};

export type AdminPermission =
  | "dashboard.access"
  | "players.view"
  | "support.manage"
  | "punishments.manage"
  | "ranks.manage"
  | "coins.manage"
  | "servers.manage"
  | "store.manage"
  | "news.manage"
  | "audit.view"
  | "roles.manage";

export const PERMISSION_MIN_ROLE: Record<AdminPermission, StaffRole> = {
  "dashboard.access": "support",
  "players.view": "support",
  "support.manage": "support",
  "punishments.manage": "moderator",
  "ranks.manage": "admin",
  "coins.manage": "admin",
  "servers.manage": "admin",
  "store.manage": "admin",
  "news.manage": "admin",
  "audit.view": "admin",
  "roles.manage": "founder",
};

export function normalizeRole(raw?: string | null): StaffRole {
  const val = (raw || "player").toLowerCase();
  if (val === "owner") return "founder";
  if (val === "support" || val === "moderator" || val === "admin" || val === "founder") {
    return val;
  }
  return "player";
}

export function isStaffRole(role?: string | null): boolean {
  return ROLE_LEVEL[normalizeRole(role)] >= 1;
}

export function hasPermission(role: StaffRole, permission: AdminPermission): boolean {
  return ROLE_LEVEL[role] >= ROLE_LEVEL[PERMISSION_MIN_ROLE[permission]];
}
