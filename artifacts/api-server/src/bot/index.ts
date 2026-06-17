import { Client, GatewayIntentBits, Partials } from "discord.js";
import { logger } from "../lib/logger.js";
import type { CommandMap } from "./types.js";

import vpsCommandsArr from "./commands/vps.js";
import serverCommandsArr from "./commands/server.js";
import nodeCommandsArr from "./commands/node.js";
import userCommandsArr from "./commands/user.js";
import ticketCommandsArr from "./commands/ticket.js";
import backupCommandsArr from "./commands/backup.js";
import monitoringCommandsArr from "./commands/monitoring.js";
import billingCommandsArr from "./commands/billing.js";
import adminCommandsArr from "./commands/admin.js";
import { generalCommands, makeHelpCommand } from "./commands/help.js";
import { firewallCommands, networkCommands, allocationCommands, eggNestCommands, databaseCommands } from "./commands/misc.js";
import { onReady } from "./events/ready.js";
import { onMessageCreate } from "./events/messageCreate.js";
import { onGuildCreate } from "./events/guildCreate.js";

export async function startBot(): Promise<Client | null> {
  const token = process.env["DISCORD_BOT_TOKEN"];
  if (!token) {
    logger.warn("DISCORD_BOT_TOKEN not set — bot will not start");
    return null;
  }

  const client = new Client({
    intents: [
      GatewayIntentBits.Guilds,
      GatewayIntentBits.GuildMessages,
      GatewayIntentBits.MessageContent,
      GatewayIntentBits.GuildMembers,
      GatewayIntentBits.DirectMessages,
    ],
    partials: [Partials.Channel, Partials.Message],
  });

  // ── Load all commands ───────────────────────────────────────────────────
  const allCommands = [
    ...vpsCommandsArr,
    ...serverCommandsArr,
    ...nodeCommandsArr,
    ...userCommandsArr,
    ...ticketCommandsArr,
    ...backupCommandsArr,
    ...monitoringCommandsArr,
    ...billingCommandsArr,
    ...adminCommandsArr,
    ...generalCommands,
    ...firewallCommands,
    ...networkCommands,
    ...allocationCommands,
    ...eggNestCommands,
    ...databaseCommands,
  ];

  const commands: CommandMap = new Map();
  for (const cmd of allCommands) {
    if (!commands.has(cmd.name)) commands.set(cmd.name, cmd);
  }

  // Register help command after building the map
  const helpCmd = makeHelpCommand(commands);
  commands.set(helpCmd.name, helpCmd);

  logger.info(`Loaded ${commands.size} commands`);

  // ── Event handlers ──────────────────────────────────────────────────────
  client.once("ready", () => onReady(client, commands));
  client.on("messageCreate", (msg) => onMessageCreate(msg, commands));
  client.on("guildCreate", (guild) => onGuildCreate(guild));
  client.on("error", (err) => logger.error({ err }, "Discord client error"));
  client.on("warn", (info) => logger.warn({ info }, "Discord client warning"));
  client.on("disconnect", () => logger.warn("Discord client disconnected"));

  // ── Login ───────────────────────────────────────────────────────────────
  await client.login(token);
  return client;
}
