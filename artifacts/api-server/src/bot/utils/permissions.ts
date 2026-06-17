import { type Message, type GuildMember } from "discord.js";
import { db } from "@workspace/db";
import { usersTable, guildsTable } from "@workspace/db";
import { eq } from "drizzle-orm";

export type PermLevel = "user" | "staff" | "admin" | "owner";

export async function getPermLevel(message: Message): Promise<PermLevel> {
  if (!message.guild) return "user";

  const [guildRecord] = await db.select().from(guildsTable).where(eq(guildsTable.discordId, message.guild.id));
  const member = message.member as GuildMember;
  if (!member) return "user";

  if (message.guild.ownerId === message.author.id) return "owner";
  if (guildRecord?.adminRoleId && member.roles.cache.has(guildRecord.adminRoleId)) return "admin";
  if (guildRecord?.staffRoleId && member.roles.cache.has(guildRecord.staffRoleId)) return "staff";
  if (member.permissions.has("Administrator")) return "admin";
  if (member.permissions.has("ManageGuild")) return "admin";
  return "user";
}

export function hasPermission(userLevel: PermLevel, required: PermLevel): boolean {
  const levels: PermLevel[] = ["user", "staff", "admin", "owner"];
  return levels.indexOf(userLevel) >= levels.indexOf(required);
}

export async function requirePerm(message: Message, required: PermLevel): Promise<boolean> {
  const level = await getPermLevel(message);
  return hasPermission(level, required);
}

export async function getOrCreateUser(discordId: string, username: string, guildId?: number) {
  const [existing] = await db.select().from(usersTable).where(eq(usersTable.discordId, discordId));
  if (existing) {
    await db.update(usersTable).set({ username, lastSeen: new Date() }).where(eq(usersTable.discordId, discordId));
    return existing;
  }
  const [created] = await db.insert(usersTable).values({ discordId, username, guildId }).returning();
  return created;
}
