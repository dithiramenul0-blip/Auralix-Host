import { type Message } from "discord.js";
import { db } from "@workspace/db";
import { guildsTable, usersTable, commandsTable, commandUsageLogsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { logger } from "../../lib/logger.js";
import type { CommandMap } from "../types.js";
import { errorEmbed } from "../utils/embed.js";
import { getOrCreateUser } from "../utils/permissions.js";

const cooldowns = new Map<string, Map<string, number>>();

export async function onMessageCreate(message: Message, commands: CommandMap): Promise<void> {
  if (message.author.bot || !message.guild) return;

  let prefix = "!";
  try {
    const [guild] = await db.select({ prefix: guildsTable.prefix }).from(guildsTable).where(eq(guildsTable.discordId, message.guild.id));
    if (guild?.prefix) prefix = guild.prefix;
  } catch {
    // Use default prefix if DB lookup fails
  }

  if (!message.content.startsWith(prefix)) return;

  const args = message.content.slice(prefix.length).trim().split(/\s+/);
  const commandName = args.shift()?.toLowerCase();
  if (!commandName) return;

  let cmd = commands.get(commandName);
  if (!cmd) {
    for (const [, c] of commands) {
      if (c.aliases?.includes(commandName)) { cmd = c; break; }
    }
  }
  if (!cmd) return;

  // Check if user is banned
  try {
    const [user] = await db.select({ isBanned: usersTable.isBanned, banReason: usersTable.banReason })
      .from(usersTable)
      .where(eq(usersTable.discordId, message.author.id));
    if (user?.isBanned) {
      await message.reply({ embeds: [errorEmbed("Banned", `You are banned from using AuraliX. Reason: ${user.banReason ?? "No reason provided"}`)] });
      return;
    }
  } catch { /* proceed */ }

  // Cooldown check
  if (!cooldowns.has(cmd.name)) cooldowns.set(cmd.name, new Map());
  const now = Date.now();
  const timestamps = cooldowns.get(cmd.name)!;
  const cooldownMs = (cmd.cooldown ?? 3) * 1000;
  const expiry = timestamps.get(message.author.id);
  if (expiry && now < expiry) {
    const remaining = ((expiry - now) / 1000).toFixed(1);
    await message.reply({ embeds: [errorEmbed("Cooldown", `Please wait **${remaining}s** before using \`${prefix}${cmd.name}\` again.`)] });
    return;
  }
  timestamps.set(message.author.id, now + cooldownMs);
  setTimeout(() => timestamps.delete(message.author.id), cooldownMs);

  // Log & execute
  let success = true;
  let errorMessage: string | undefined;
  try {
    await cmd.execute(message, args, message.client);
  } catch (err) {
    success = false;
    errorMessage = err instanceof Error ? err.message : String(err);
    logger.error({ err, command: cmd.name, userId: message.author.id }, `Command error: ${cmd.name}`);
    try {
      await message.reply({ embeds: [errorEmbed("Command Error", "An internal error occurred. Please try again.", errorMessage)] });
    } catch { /* ignore reply failure */ }
  }

  // Log usage
  try {
    const user = await getOrCreateUser(message.author.id, message.author.username);
    await db.insert(commandUsageLogsTable).values({
      commandName: cmd.name,
      userId: user.id,
      discordId: message.author.id,
      args: args.join(" "),
      success,
      errorMessage,
    });
    await db.update(commandsTable).set({ usageCount: db.$count(commandsTable, eq(commandsTable.name, cmd.name)) as unknown as number }).where(eq(commandsTable.name, cmd.name));
  } catch { /* non-critical */ }
}
