import { type Client, ActivityType } from "discord.js";
import { db } from "@workspace/db";
import { commandsTable } from "@workspace/db";
import { logger } from "../../lib/logger.js";
import type { CommandMap } from "../types.js";

export async function onReady(client: Client, commands: CommandMap): Promise<void> {
  logger.info(`AuraliX bot logged in as ${client.user?.tag}`);

  client.user?.setPresence({
    activities: [{ name: "!help | AuraliX Enterprise", type: ActivityType.Watching }],
    status: "online",
  });

  await syncCommandsToDb(commands);

  logger.info(`Bot ready: ${commands.size} commands loaded across ${client.guilds.cache.size} guilds`);
}

async function syncCommandsToDb(commands: CommandMap): Promise<void> {
  try {
    const seen = new Set<string>();
    for (const [, cmd] of commands) {
      if (seen.has(cmd.name)) continue;
      seen.add(cmd.name);
      await db.insert(commandsTable).values({
        name: cmd.name,
        description: cmd.description,
        usage: cmd.usage,
        category: cmd.category,
        adminOnly: cmd.adminOnly ?? false,
        staffOnly: cmd.staffOnly ?? false,
        ownerOnly: cmd.ownerOnly ?? false,
        aliases: cmd.aliases?.join(",") ?? "",
        cooldown: cmd.cooldown ?? 3,
      }).onConflictDoUpdate({
        target: commandsTable.name,
        set: {
          description: cmd.description,
          usage: cmd.usage,
          category: cmd.category,
          adminOnly: cmd.adminOnly ?? false,
          staffOnly: cmd.staffOnly ?? false,
          aliases: cmd.aliases?.join(",") ?? "",
        },
      });
    }
    logger.info(`Synced ${seen.size} commands to database`);
  } catch (err) {
    logger.error({ err }, "Failed to sync commands to DB");
  }
}
