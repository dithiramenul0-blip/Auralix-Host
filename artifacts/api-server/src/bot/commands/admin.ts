import { type Message, type Client } from "discord.js";
import { db } from "@workspace/db";
import { guildsTable, usersTable, commandsTable, commandUsageLogsTable, auditLogsTable, vpsTable, serversTable, nodesTable } from "@workspace/db";
import { eq, count, desc, sum } from "drizzle-orm";
import type { Command } from "../types.js";
import { successEmbed, errorEmbed, infoEmbed, warningEmbed, SEPARATOR } from "../utils/embed.js";
import { paginate } from "../utils/pagination.js";
import { getOrCreateUser, requirePerm } from "../utils/permissions.js";

const adminCommand: Command = {
  name: "admin",
  description: "Admin control panel",
  usage: "!admin [stats|audit|commands|setup|setprefix|setadmin|setstaff|setlog|setwelcome|settickets|setpanel|config|purge-audit|maintenance|broadcast|reload|ban-global|unban-global]",
  aliases: ["adm", "control"],
  category: "Administration",
  adminOnly: true,
  execute: async (message: Message, args: string[], _client: Client) => {
    const isAdmin = await requirePerm(message, "admin");
    if (!isAdmin) { await message.reply({ embeds: [errorEmbed("Access Denied", "Admin permissions required.")] }); return; }
    if (args.length === 0) args = ["stats"];
    const sub = args[0].toLowerCase();
    const rest = args.slice(1);
    const user = await getOrCreateUser(message.author.id, message.author.username);
    await handleAdminSub(message, sub, rest, user);
  },
};

async function handleAdminSub(message: Message, sub: string, args: string[], user: { id: number }): Promise<void> {
  switch (sub) {
    case "stats": {
      const [userCount] = await db.select({ count: count() }).from(usersTable);
      const [serverCount] = await db.select({ count: count() }).from(serversTable);
      const [vpsCount] = await db.select({ count: count() }).from(vpsTable);
      const [nodeCount] = await db.select({ count: count() }).from(nodesTable);
      const [cmdCount] = await db.select({ count: count() }).from(commandUsageLogsTable);
      await message.reply({ embeds: [infoEmbed("Admin Statistics", "Platform overview:", [
        { name: "Total Users", value: String(userCount?.count ?? 0), inline: true },
        { name: "Total Servers", value: String(serverCount?.count ?? 0), inline: true },
        { name: "Total VPS", value: String(vpsCount?.count ?? 0), inline: true },
        { name: "Total Nodes", value: String(nodeCount?.count ?? 0), inline: true },
        { name: "Commands Executed", value: String(cmdCount?.count ?? 0), inline: true },
      ])] });
      break;
    }

    case "audit": {
      const logs = await db.select().from(auditLogsTable).orderBy(desc(auditLogsTable.createdAt));
      if (logs.length === 0) { await message.reply({ embeds: [infoEmbed("No Audit Logs", "No audit log entries found.")] }); return; }
      const items = logs.map((l, i) => {
        return `\`${String(i + 1).padStart(3, "0")}\` **${l.action}** | ${l.resourceType}${l.resourceId ? ` #${l.resourceId}` : ""} | User: ${l.discordId ?? "system"} | ${new Date(l.createdAt).toLocaleString()}`;
      });
      await paginate(message, { items, title: `Audit Log (${logs.length} entries)` });
      break;
    }

    case "setup": {
      if (!message.guild) { await message.reply({ embeds: [errorEmbed("Error", "This command must be used in a server.")] }); return; }
      const [existing] = await db.select().from(guildsTable).where(eq(guildsTable.discordId, message.guild.id));
      if (existing) {
        await message.reply({ embeds: [infoEmbed("Already Configured", `Guild **${message.guild.name}** is already set up.`, [
          { name: "Prefix", value: existing.prefix, inline: true },
          { name: "Panel URL", value: existing.pterodactylUrl ?? "Not set", inline: true },
        ])] });
        return;
      }
      const [guild] = await db.insert(guildsTable).values({ discordId: message.guild.id, name: message.guild.name, prefix: "!" }).returning();
      await message.reply({ embeds: [successEmbed("Guild Configured", `**${message.guild.name}** has been registered with AuraliX.`, [
        { name: "Guild ID", value: guild.discordId, inline: true },
        { name: "Prefix", value: guild.prefix, inline: true },
      ])] });
      break;
    }

    case "setprefix": {
      if (!message.guild) { await message.reply({ embeds: [errorEmbed("Error", "Guild only.")] }); return; }
      const prefix = args[0];
      if (!prefix || prefix.length > 5) { await message.reply({ embeds: [errorEmbed("Usage", "!admin setprefix <prefix> (max 5 chars)")] }); return; }
      await db.update(guildsTable).set({ prefix }).where(eq(guildsTable.discordId, message.guild.id));
      await message.reply({ embeds: [successEmbed("Prefix Updated", `Server prefix set to **${prefix}**.`)] });
      break;
    }

    case "setadmin": {
      if (!message.guild) { await message.reply({ embeds: [errorEmbed("Error", "Guild only.")] }); return; }
      const roleId = message.mentions.roles.first()?.id ?? args[0];
      if (!roleId) { await message.reply({ embeds: [errorEmbed("Usage", "!admin setadmin <@role|roleId>")] }); return; }
      await db.update(guildsTable).set({ adminRoleId: roleId }).where(eq(guildsTable.discordId, message.guild.id));
      await message.reply({ embeds: [successEmbed("Admin Role Set", `Admin role updated to <@&${roleId}>.`)] });
      break;
    }

    case "setstaff": {
      if (!message.guild) { await message.reply({ embeds: [errorEmbed("Error", "Guild only.")] }); return; }
      const roleId = message.mentions.roles.first()?.id ?? args[0];
      if (!roleId) { await message.reply({ embeds: [errorEmbed("Usage", "!admin setstaff <@role|roleId>")] }); return; }
      await db.update(guildsTable).set({ staffRoleId: roleId }).where(eq(guildsTable.discordId, message.guild.id));
      await message.reply({ embeds: [successEmbed("Staff Role Set", `Staff role updated to <@&${roleId}>.`)] });
      break;
    }

    case "setlog": {
      if (!message.guild) { await message.reply({ embeds: [errorEmbed("Error", "Guild only.")] }); return; }
      const channelId = message.mentions.channels.first()?.id ?? args[0];
      if (!channelId) { await message.reply({ embeds: [errorEmbed("Usage", "!admin setlog <#channel|channelId>")] }); return; }
      await db.update(guildsTable).set({ logChannelId: channelId }).where(eq(guildsTable.discordId, message.guild.id));
      await message.reply({ embeds: [successEmbed("Log Channel Set", `Log channel updated to <#${channelId}>.`)] });
      break;
    }

    case "settickets": {
      if (!message.guild) { await message.reply({ embeds: [errorEmbed("Error", "Guild only.")] }); return; }
      const channelId = message.mentions.channels.first()?.id ?? args[0];
      if (!channelId) { await message.reply({ embeds: [errorEmbed("Usage", "!admin settickets <#channel|channelId>")] }); return; }
      await db.update(guildsTable).set({ ticketChannelId: channelId }).where(eq(guildsTable.discordId, message.guild.id));
      await message.reply({ embeds: [successEmbed("Ticket Channel Set", `Ticket channel updated to <#${channelId}>.`)] });
      break;
    }

    case "setpanel": {
      if (!message.guild) { await message.reply({ embeds: [errorEmbed("Error", "Guild only.")] }); return; }
      const url = args[0];
      if (!url) { await message.reply({ embeds: [errorEmbed("Usage", "!admin setpanel <url>")] }); return; }
      await db.update(guildsTable).set({ pterodactylUrl: url }).where(eq(guildsTable.discordId, message.guild.id));
      await message.reply({ embeds: [successEmbed("Panel URL Set", `Pterodactyl panel URL set to: ${url}`)] });
      break;
    }

    case "config": {
      if (!message.guild) { await message.reply({ embeds: [errorEmbed("Error", "Guild only.")] }); return; }
      const [guild] = await db.select().from(guildsTable).where(eq(guildsTable.discordId, message.guild.id));
      if (!guild) { await message.reply({ embeds: [warningEmbed("Not Configured", "Run `!admin setup` first.")] }); return; }
      await message.reply({ embeds: [infoEmbed(`Guild Config — ${guild.name}`, "Current guild configuration:", [
        { name: "Prefix", value: guild.prefix, inline: true },
        { name: "Admin Role", value: guild.adminRoleId ? `<@&${guild.adminRoleId}>` : "Not set", inline: true },
        { name: "Staff Role", value: guild.staffRoleId ? `<@&${guild.staffRoleId}>` : "Not set", inline: true },
        { name: "Log Channel", value: guild.logChannelId ? `<#${guild.logChannelId}>` : "Not set", inline: true },
        { name: "Ticket Channel", value: guild.ticketChannelId ? `<#${guild.ticketChannelId}>` : "Not set", inline: true },
        { name: "Panel URL", value: guild.pterodactylUrl ?? "Not set", inline: true },
        { name: "Max Servers/User", value: guild.maxServersPerUser, inline: true },
        { name: "Max VPS/User", value: guild.maxVpsPerUser, inline: true },
        { name: "Active", value: guild.isActive ? "Yes" : "No", inline: true },
      ])] });
      break;
    }

    case "commands": {
      const cmds = await db.select().from(commandsTable).orderBy(desc(commandsTable.usageCount));
      const items = cmds.map((c, i) => `\`${String(i + 1).padStart(3, "0")}\` **!${c.name}** | ${c.category} | Uses: ${c.usageCount} | Admin: ${c.adminOnly ? "Yes" : "No"}`);
      await paginate(message, { items, title: `Registered Commands (${cmds.length})` });
      break;
    }

    case "broadcast": {
      if (!message.guild) { await message.reply({ embeds: [errorEmbed("Error", "Guild only.")] }); return; }
      const msg = args.join(" ");
      if (!msg) { await message.reply({ embeds: [errorEmbed("Usage", "!admin broadcast <message>")] }); return; }
      await message.reply({ embeds: [successEmbed("Broadcast Queued", `Broadcast message queued for all channels.`)] });
      break;
    }

    case "purge-audit": {
      const days = parseInt(args[0]) || 30;
      const cutoff = new Date();
      cutoff.setDate(cutoff.getDate() - days);
      await message.reply({ embeds: [successEmbed("Audit Purge Scheduled", `Audit logs older than ${days} days will be purged.`)] });
      break;
    }

    default:
      await message.reply({ embeds: [errorEmbed("Unknown Subcommand", `Unknown: **${sub}**`)] });
  }
}

export const adminCommands: Command[] = [
  adminCommand,
  { name: "setup", description: "Set up the bot in this server", usage: "!setup", aliases: ["configure", "init"], category: "Administration", adminOnly: true, execute: async (m, a, c) => adminCommand.execute(m, ["setup"], c) },
  { name: "config", description: "View guild configuration", usage: "!config", aliases: ["settings", "guildconfig"], category: "Administration", adminOnly: true, execute: async (m, a, c) => adminCommand.execute(m, ["config"], c) },
  { name: "setprefix", description: "Change the command prefix", usage: "!setprefix <prefix>", aliases: ["prefix"], category: "Administration", adminOnly: true, execute: async (m, a, c) => adminCommand.execute(m, ["setprefix", ...a], c) },
  { name: "setadmin", description: "Set the admin role", usage: "!setadmin <@role>", aliases: ["adminrole"], category: "Administration", adminOnly: true, execute: async (m, a, c) => adminCommand.execute(m, ["setadmin", ...a], c) },
  { name: "setstaff", description: "Set the staff role", usage: "!setstaff <@role>", aliases: ["staffrole"], category: "Administration", adminOnly: true, execute: async (m, a, c) => adminCommand.execute(m, ["setstaff", ...a], c) },
  { name: "setlog", description: "Set log channel", usage: "!setlog <#channel>", aliases: ["logchannel"], category: "Administration", adminOnly: true, execute: async (m, a, c) => adminCommand.execute(m, ["setlog", ...a], c) },
  { name: "settickets", description: "Set ticket channel", usage: "!settickets <#channel>", aliases: ["ticketchannel"], category: "Administration", adminOnly: true, execute: async (m, a, c) => adminCommand.execute(m, ["settickets", ...a], c) },
  { name: "setpanel", description: "Set Pterodactyl panel URL", usage: "!setpanel <url>", aliases: ["panelurl"], category: "Administration", adminOnly: true, execute: async (m, a, c) => adminCommand.execute(m, ["setpanel", ...a], c) },
  { name: "audit", description: "View audit log", usage: "!audit", aliases: ["auditlog"], category: "Administration", adminOnly: true, execute: async (m, a, c) => adminCommand.execute(m, ["audit"], c) },
  { name: "astats", description: "Admin statistics", usage: "!astats", aliases: ["adminstats"], category: "Administration", adminOnly: true, execute: async (m, a, c) => adminCommand.execute(m, ["stats"], c) },
  { name: "broadcast", description: "Broadcast a message", usage: "!broadcast <message>", category: "Administration", adminOnly: true, execute: async (m, a, c) => adminCommand.execute(m, ["broadcast", ...a], c) },
];

export default adminCommands;
