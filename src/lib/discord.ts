export const DEFAULT_DISCORD_INVITE = "https://discord.gg/KJqF4MDw2";

export function isValidDiscordInviteUrl(raw: string): boolean {
  try {
    const u = new URL(raw.trim());
    if (u.protocol !== "https:") return false;
    const host = u.hostname.toLowerCase();
    return (
      host === "discord.gg" ||
      host === "www.discord.gg" ||
      host === "discord.com" ||
      host === "www.discord.com"
    );
  } catch {
    return false;
  }
}
