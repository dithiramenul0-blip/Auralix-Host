import { type Message, type Client } from "discord.js";
import { db } from "@workspace/db";
import { usersTable, vpsTable, serversTable, billingTable, subscriptionsTable, auditLogsTable } from "@workspace/db";
import { eq, and, sum, count } from "drizzle-orm";
import type { Command } from "../types.js";
import { successEmbed, errorEmbed, infoEmbed, warningEmbed, SEPARATOR, formatBytes } from "../utils/embed.js";
import { paginate, confirmAction } from "../utils/pagination.js";
import { getOrCreateUser, requirePerm } from "../utils/permissions.js";

const userCommand: Command = {
  name: "user",
  description: "User management commands",
  usage: "!user [info|list|ban|unban|credits|addcredits|removecredits|setcredits|setrole|servers|vps|resources|whitelist|blacklist|notes|resetpanel|link|unlink|history|stats|purge|lookup|rename]",
  aliases: ["u", "member"],
  category: "User Management",
  execute: async (message: Message, args: string[], _client: Client) => {
    if (args.length === 0) {
      await message.reply({ embeds: [infoEmbed("User Manager", "Use !user <subcommand>", [
        { name: `${SEPARATOR}\nSubcommands\n${SEPARATOR}`, value: "info, list, ban, unban, credits, addcredits, removecredits, setcredits, setrole, servers, vps, resources, whitelist, blacklist, notes, resetpanel, link, unlink, history, stats, purge, lookup, rename" }
      ])] });
      return;
    }
    const sub = args[0].toLowerCase();
    const rest = args.slice(1);
    const caller = await getOrCreateUser(message.author.id, message.author.username);
    const isAdmin = await requirePerm(message, "admin");
    const isStaff = await requirePerm(message, "staff");
    await handleUserSub(message, sub, rest, caller, isAdmin, isStaff);
  },
};

async function handleUserSub(message: Message, sub: string, args: string[], caller: { id: number }, isAdmin: boolean, isStaff: boolean): Promise<void> {
  switch (sub) {
    case "info": {
      const lookup = args[0];
      if (!lookup) { await message.reply({ embeds: [errorEmbed("Usage", "!user info <@mention|userId|discordId>")] }); return; }
      const mention = message.mentions.users.first();
      let targetUser;
      if (mention) {
        [targetUser] = await db.select().from(usersTable).where(eq(usersTable.discordId, mention.id));
      } else {
        const id = parseInt(lookup);
        if (!isNaN(id)) {
          [targetUser] = await db.select().from(usersTable).where(eq(usersTable.id, id));
        } else {
          [targetUser] = await db.select().from(usersTable).where(eq(usersTable.discordId, lookup));
        }
      }
      if (!targetUser) { await message.reply({ embeds: [errorEmbed("Not Found", "User not found.")] }); return; }
      const [srvCount] = await db.select({ count: count() }).from(serversTable).where(eq(serversTable.userId, targetUser.id));
      const [vpsCount] = await db.select({ count: count() }).from(vpsTable).where(eq(vpsTable.userId, targetUser.id));
      await message.reply({ embeds: [infoEmbed(`User — ${targetUser.username}`, "User profile information:", [
        { name: "Discord ID", value: targetUser.discordId, inline: true },
        { name: "Role", value: targetUser.role.toUpperCase(), inline: true },
        { name: "Credits", value: String(targetUser.credits), inline: true },
        { name: "Servers", value: String(srvCount?.count ?? 0), inline: true },
        { name: "VPS Instances", value: String(vpsCount?.count ?? 0), inline: true },
        { name: "Panel Email", value: targetUser.panelEmail ?? "Not linked", inline: true },
        { name: "Banned", value: targetUser.isBanned ? `Yes — ${targetUser.banReason ?? "No reason"}` : "No", inline: true },
        { name: "Panel ID", value: targetUser.pterodactylId ?? "Not linked", inline: true },
        { name: "Joined", value: new Date(targetUser.createdAt).toLocaleDateString(), inline: true },
      ])] });
      break;
    }

    case "list": {
      if (!isAdmin && !isStaff) { await message.reply({ embeds: [errorEmbed("Access Denied", "Staff permissions required.")] }); return; }
      const users = await db.select().from(usersTable).orderBy(usersTable.createdAt);
      const items = users.map((u, i) => {
        const icon = u.isBanned ? "🔴" : u.role === "admin" ? "🟡" : "🟢";
        return `\`${String(i + 1).padStart(3, "0")}\` ${icon} **${u.username}** | ${u.discordId} | ${u.role.toUpperCase()} | Credits: ${u.credits} | ID: ${u.id}`;
      });
      await paginate(message, { items, title: `Users (${users.length})` });
      break;
    }

    case "ban": {
      if (!isAdmin && !isStaff) { await message.reply({ embeds: [errorEmbed("Access Denied", "Staff permissions required.")] }); return; }
      const mention = message.mentions.users.first();
      if (!mention && !args[0]) { await message.reply({ embeds: [errorEmbed("Usage", "!user ban <@mention|userId> [reason]")] }); return; }
      const discordId = mention?.id ?? args[0];
      const reason = (mention ? args.slice(0) : args.slice(1)).join(" ") || "No reason provided";
      const [target] = await db.select().from(usersTable).where(eq(usersTable.discordId, discordId));
      if (!target) { await message.reply({ embeds: [errorEmbed("Not Found", "User not found.")] }); return; }
      if (target.isBanned) { await message.reply({ embeds: [warningEmbed("Already Banned", `${target.username} is already banned.`)] }); return; }
      await db.update(usersTable).set({ isBanned: true, banReason: reason, bannedAt: new Date(), bannedById: message.author.id }).where(eq(usersTable.discordId, discordId));
      await db.insert(auditLogsTable).values({ userId: caller.id, discordId: message.author.id, action: "user.ban", resourceType: "user", resourceId: target.id, details: `Banned ${target.username}: ${reason}` });
      await message.reply({ embeds: [warningEmbed("User Banned", `**${target.username}** has been banned.`, `Reason: ${reason}`)] });
      break;
    }

    case "unban": {
      if (!isAdmin && !isStaff) { await message.reply({ embeds: [errorEmbed("Access Denied", "Staff permissions required.")] }); return; }
      const mention = message.mentions.users.first();
      const discordId = mention?.id ?? args[0];
      if (!discordId) { await message.reply({ embeds: [errorEmbed("Usage", "!user unban <@mention|userId>")] }); return; }
      const [target] = await db.select().from(usersTable).where(eq(usersTable.discordId, discordId));
      if (!target) { await message.reply({ embeds: [errorEmbed("Not Found", "User not found.")] }); return; }
      await db.update(usersTable).set({ isBanned: false, banReason: null, bannedAt: null, bannedById: null }).where(eq(usersTable.discordId, discordId));
      await db.insert(auditLogsTable).values({ userId: caller.id, discordId: message.author.id, action: "user.unban", resourceType: "user", resourceId: target.id, details: `Unbanned ${target.username}` });
      await message.reply({ embeds: [successEmbed("User Unbanned", `**${target.username}** has been unbanned.`)] });
      break;
    }

    case "credits": {
      const mention = message.mentions.users.first();
      const discordId = mention?.id ?? args[0];
      if (!discordId) { await message.reply({ embeds: [errorEmbed("Usage", "!user credits <@mention|userId>")] }); return; }
      const [target] = await db.select().from(usersTable).where(eq(usersTable.discordId, discordId));
      if (!target) { await message.reply({ embeds: [errorEmbed("Not Found", "User not found.")] }); return; }
      await message.reply({ embeds: [infoEmbed(`Credits — ${target.username}`, "User credit balance:", [
        { name: "Available Credits", value: String(target.credits), inline: true },
      ])] });
      break;
    }

    case "addcredits": {
      if (!isAdmin) { await message.reply({ embeds: [errorEmbed("Access Denied", "Admin permissions required.")] }); return; }
      const mention = message.mentions.users.first();
      const discordId = mention?.id ?? args[0];
      const amount = parseFloat(mention ? args[0] : args[1]);
      if (!discordId || isNaN(amount)) { await message.reply({ embeds: [errorEmbed("Usage", "!user addcredits <@mention|userId> <amount>")] }); return; }
      const [target] = await db.select().from(usersTable).where(eq(usersTable.discordId, discordId));
      if (!target) { await message.reply({ embeds: [errorEmbed("Not Found", "User not found.")] }); return; }
      const newCredits = parseFloat(String(target.credits)) + amount;
      await db.update(usersTable).set({ credits: String(newCredits) }).where(eq(usersTable.discordId, discordId));
      await db.insert(auditLogsTable).values({ userId: caller.id, discordId: message.author.id, action: "user.addcredits", resourceType: "user", resourceId: target.id, details: `Added ${amount} credits` });
      await message.reply({ embeds: [successEmbed("Credits Added", `Added **${amount}** credits to **${target.username}**. New balance: **${newCredits}**.`)] });
      break;
    }

    case "removecredits": {
      if (!isAdmin) { await message.reply({ embeds: [errorEmbed("Access Denied", "Admin permissions required.")] }); return; }
      const mention = message.mentions.users.first();
      const discordId = mention?.id ?? args[0];
      const amount = parseFloat(mention ? args[0] : args[1]);
      if (!discordId || isNaN(amount)) { await message.reply({ embeds: [errorEmbed("Usage", "!user removecredits <@mention|userId> <amount>")] }); return; }
      const [target] = await db.select().from(usersTable).where(eq(usersTable.discordId, discordId));
      if (!target) { await message.reply({ embeds: [errorEmbed("Not Found", "User not found.")] }); return; }
      const newCredits = Math.max(0, parseFloat(String(target.credits)) - amount);
      await db.update(usersTable).set({ credits: String(newCredits) }).where(eq(usersTable.discordId, discordId));
      await message.reply({ embeds: [successEmbed("Credits Removed", `Removed **${amount}** credits from **${target.username}**. New balance: **${newCredits}**.`)] });
      break;
    }

    case "setcredits": {
      if (!isAdmin) { await message.reply({ embeds: [errorEmbed("Access Denied", "Admin permissions required.")] }); return; }
      const mention = message.mentions.users.first();
      const discordId = mention?.id ?? args[0];
      const amount = parseFloat(mention ? args[0] : args[1]);
      if (!discordId || isNaN(amount)) { await message.reply({ embeds: [errorEmbed("Usage", "!user setcredits <@mention|userId> <amount>")] }); return; }
      const [target] = await db.select().from(usersTable).where(eq(usersTable.discordId, discordId));
      if (!target) { await message.reply({ embeds: [errorEmbed("Not Found", "User not found.")] }); return; }
      await db.update(usersTable).set({ credits: String(amount) }).where(eq(usersTable.discordId, discordId));
      await message.reply({ embeds: [successEmbed("Credits Set", `Credits for **${target.username}** set to **${amount}**.`)] });
      break;
    }

    case "setrole": {
      if (!isAdmin) { await message.reply({ embeds: [errorEmbed("Access Denied", "Admin permissions required.")] }); return; }
      const mention = message.mentions.users.first();
      const discordId = mention?.id ?? args[0];
      const role = (mention ? args[0] : args[1])?.toLowerCase();
      if (!discordId || !role) { await message.reply({ embeds: [errorEmbed("Usage", "!user setrole <@mention|userId> <user|staff|admin>")] }); return; }
      if (!["user", "staff", "admin"].includes(role)) { await message.reply({ embeds: [errorEmbed("Invalid Role", "Role must be: user, staff, or admin.")] }); return; }
      const [target] = await db.select().from(usersTable).where(eq(usersTable.discordId, discordId));
      if (!target) { await message.reply({ embeds: [errorEmbed("Not Found", "User not found.")] }); return; }
      await db.update(usersTable).set({ role }).where(eq(usersTable.discordId, discordId));
      await db.insert(auditLogsTable).values({ userId: caller.id, discordId: message.author.id, action: "user.setrole", resourceType: "user", resourceId: target.id, details: `Set role to ${role}` });
      await message.reply({ embeds: [successEmbed("Role Updated", `**${target.username}**'s role set to **${role.toUpperCase()}**.`)] });
      break;
    }

    case "servers": {
      const mention = message.mentions.users.first();
      const discordId = mention?.id ?? args[0];
      if (!discordId) { await message.reply({ embeds: [errorEmbed("Usage", "!user servers <@mention|userId>")] }); return; }
      const [target] = await db.select().from(usersTable).where(eq(usersTable.discordId, discordId));
      if (!target) { await message.reply({ embeds: [errorEmbed("Not Found", "User not found.")] }); return; }
      if (!isAdmin && !isStaff && target.discordId !== message.author.id) { await message.reply({ embeds: [errorEmbed("Access Denied", "You can only view your own servers.")] }); return; }
      const servers = await db.select().from(serversTable).where(eq(serversTable.userId, target.id));
      if (servers.length === 0) { await message.reply({ embeds: [infoEmbed("No Servers", `**${target.username}** has no servers.`)] }); return; }
      const items = servers.map((s, i) => {
        const icon = s.status === "running" ? "🟢" : "🔴";
        return `\`${i + 1}\` ${icon} **${s.name}** | ${s.ramMb}MB RAM | ${s.cpuPercent}% CPU | ID: ${s.id}`;
      });
      await paginate(message, { items, title: `Servers — ${target.username}` });
      break;
    }

    case "vps": {
      const mention = message.mentions.users.first();
      const discordId = mention?.id ?? args[0];
      if (!discordId) { await message.reply({ embeds: [errorEmbed("Usage", "!user vps <@mention|userId>")] }); return; }
      const [target] = await db.select().from(usersTable).where(eq(usersTable.discordId, discordId));
      if (!target) { await message.reply({ embeds: [errorEmbed("Not Found", "User not found.")] }); return; }
      const vpsList = await db.select().from(vpsTable).where(eq(vpsTable.userId, target.id));
      if (vpsList.length === 0) { await message.reply({ embeds: [infoEmbed("No VPS", `**${target.username}** has no VPS instances.`)] }); return; }
      const items = vpsList.map((v, i) => {
        const icon = v.status === "running" ? "🟢" : "🔴";
        return `\`${i + 1}\` ${icon} **${v.name}** | ${v.type.toUpperCase()} | ${v.ramMb}MB RAM | ${v.ipAddress ?? "No IP"} | ID: ${v.id}`;
      });
      await paginate(message, { items, title: `VPS — ${target.username}` });
      break;
    }

    case "resources": {
      const mention = message.mentions.users.first();
      const discordId = mention?.id ?? message.author.id;
      const [target] = await db.select().from(usersTable).where(eq(usersTable.discordId, mention?.id ?? message.author.id));
      if (!target) { await message.reply({ embeds: [errorEmbed("Not Found", "User not found.")] }); return; }
      const [srvCount] = await db.select({ count: count() }).from(serversTable).where(eq(serversTable.userId, target.id));
      const [vpsCount] = await db.select({ count: count() }).from(vpsTable).where(eq(vpsTable.userId, target.id));
      const subs = await db.select().from(subscriptionsTable).where(and(eq(subscriptionsTable.userId, target.id), eq(subscriptionsTable.status, "active")));
      const activeSub = subs[0];
      await message.reply({ embeds: [infoEmbed(`Resources — ${target.username}`, "User resource summary:", [
        { name: "Servers", value: String(srvCount?.count ?? 0), inline: true },
        { name: "VPS Instances", value: String(vpsCount?.count ?? 0), inline: true },
        { name: "Credits", value: String(target.credits), inline: true },
        { name: "Active Plan", value: activeSub?.planName ?? "No active plan", inline: true },
        { name: "Server Limit", value: activeSub ? String(activeSub.serverLimit) : "1", inline: true },
        { name: "RAM Limit", value: activeSub ? `${activeSub.ramMb} MB` : "1024 MB", inline: true },
      ])] });
      break;
    }

    case "notes": {
      if (!isAdmin && !isStaff) { await message.reply({ embeds: [errorEmbed("Access Denied", "Staff permissions required.")] }); return; }
      const mention = message.mentions.users.first();
      const discordId = mention?.id ?? args[0];
      const notes = (mention ? args.slice(0) : args.slice(1)).join(" ");
      if (!discordId) { await message.reply({ embeds: [errorEmbed("Usage", "!user notes <@mention|userId> [notes...]")] }); return; }
      const [target] = await db.select().from(usersTable).where(eq(usersTable.discordId, discordId));
      if (!target) { await message.reply({ embeds: [errorEmbed("Not Found", "User not found.")] }); return; }
      await db.update(usersTable).set({ notes: notes || null }).where(eq(usersTable.discordId, discordId));
      await message.reply({ embeds: [successEmbed("Notes Updated", `Notes for **${target.username}** updated.`)] });
      break;
    }

    case "stats": {
      if (!isAdmin && !isStaff) { await message.reply({ embeds: [errorEmbed("Access Denied", "Staff permissions required.")] }); return; }
      const [total] = await db.select({ count: count() }).from(usersTable);
      const [banned] = await db.select({ count: count() }).from(usersTable).where(eq(usersTable.isBanned, true));
      await message.reply({ embeds: [infoEmbed("User Statistics", "Platform user stats:", [
        { name: "Total Users", value: String(total?.count ?? 0), inline: true },
        { name: "Banned Users", value: String(banned?.count ?? 0), inline: true },
      ])] });
      break;
    }

    case "link": {
      const panelEmail = args[0];
      const pterodactylId = args[1];
      if (!panelEmail) { await message.reply({ embeds: [errorEmbed("Usage", "!user link <panelEmail> [pterodactylId]")] }); return; }
      await db.update(usersTable).set({ panelEmail, pterodactylId: pterodactylId ?? null }).where(eq(usersTable.discordId, message.author.id));
      await message.reply({ embeds: [successEmbed("Account Linked", `Your Discord account has been linked to panel email **${panelEmail}**.`)] });
      break;
    }

    case "unlink": {
      await db.update(usersTable).set({ panelEmail: null, pterodactylId: null }).where(eq(usersTable.discordId, message.author.id));
      await message.reply({ embeds: [successEmbed("Account Unlinked", "Your panel account link has been removed.")] });
      break;
    }

    case "lookup": {
      if (!isAdmin && !isStaff) { await message.reply({ embeds: [errorEmbed("Access Denied", "Staff permissions required.")] }); return; }
      const query = args.join(" ");
      if (!query) { await message.reply({ embeds: [errorEmbed("Usage", "!user lookup <query>")] }); return; }
      const users = await db.select().from(usersTable);
      const matches = users.filter(u =>
        u.username.toLowerCase().includes(query.toLowerCase()) ||
        u.discordId.includes(query) ||
        (u.panelEmail?.toLowerCase().includes(query.toLowerCase()))
      );
      if (matches.length === 0) { await message.reply({ embeds: [infoEmbed("No Results", `No users found matching: ${query}`)] }); return; }
      const items = matches.map((u, i) => `\`${i + 1}\` **${u.username}** | ${u.discordId} | ${u.role} | Email: ${u.panelEmail ?? "N/A"}`);
      await paginate(message, { items, title: `Lookup Results for "${query}"` });
      break;
    }

    case "purge": {
      if (!isAdmin) { await message.reply({ embeds: [errorEmbed("Access Denied", "Admin permissions required.")] }); return; }
      const mention = message.mentions.users.first();
      const discordId = mention?.id ?? args[0];
      if (!discordId) { await message.reply({ embeds: [errorEmbed("Usage", "!user purge <@mention|userId>")] }); return; }
      const [target] = await db.select().from(usersTable).where(eq(usersTable.discordId, discordId));
      if (!target) { await message.reply({ embeds: [errorEmbed("Not Found", "User not found.")] }); return; }
      const confirmed = await confirmAction(message, `Permanently delete user **${target.username}** and all their data?`);
      if (!confirmed) { await message.reply({ embeds: [infoEmbed("Cancelled", "User purge cancelled.")] }); return; }
      await db.delete(serversTable).where(eq(serversTable.userId, target.id));
      await db.delete(vpsTable).where(eq(vpsTable.userId, target.id));
      await db.delete(usersTable).where(eq(usersTable.id, target.id));
      await db.insert(auditLogsTable).values({ userId: caller.id, discordId: message.author.id, action: "user.purge", resourceType: "user", resourceId: target.id, details: `Purged user ${target.username}` });
      await message.reply({ embeds: [successEmbed("User Purged", `User **${target.username}** and all their resources have been purged.`)] });
      break;
    }

    default:
      await message.reply({ embeds: [errorEmbed("Unknown Subcommand", `Unknown: **${sub}**. Use \`!user\` for help.`)] });
  }
}

export const userCommands: Command[] = [
  userCommand,
  { name: "whois", description: "User info lookup", usage: "!whois <@mention>", aliases: ["userinfo", "profile"], category: "User Management", execute: async (m, a, c) => userCommand.execute(m, ["info", ...a], c) },
  { name: "ban", description: "Ban a user", usage: "!ban <@mention> [reason]", aliases: ["userban"], category: "User Management", staffOnly: true, execute: async (m, a, c) => userCommand.execute(m, ["ban", ...a], c) },
  { name: "unban", description: "Unban a user", usage: "!unban <@mention>", aliases: ["userunban"], category: "User Management", staffOnly: true, execute: async (m, a, c) => userCommand.execute(m, ["unban", ...a], c) },
  { name: "credits", description: "Check credits", usage: "!credits [<@mention>]", aliases: ["balance", "bal"], category: "User Management", execute: async (m, a, c) => userCommand.execute(m, ["credits", ...a], c) },
  { name: "addcredits", description: "Add credits to user", usage: "!addcredits <@mention> <amount>", aliases: ["givecredits"], category: "User Management", adminOnly: true, execute: async (m, a, c) => userCommand.execute(m, ["addcredits", ...a], c) },
  { name: "removecredits", description: "Remove credits from user", usage: "!removecredits <@mention> <amount>", aliases: ["deductcredits"], category: "User Management", adminOnly: true, execute: async (m, a, c) => userCommand.execute(m, ["removecredits", ...a], c) },
  { name: "setcredits", description: "Set user credits", usage: "!setcredits <@mention> <amount>", category: "User Management", adminOnly: true, execute: async (m, a, c) => userCommand.execute(m, ["setcredits", ...a], c) },
  { name: "setrole", description: "Set user role", usage: "!setrole <@mention> <role>", aliases: ["setperm"], category: "User Management", adminOnly: true, execute: async (m, a, c) => userCommand.execute(m, ["setrole", ...a], c) },
  { name: "userlist", description: "List all users", usage: "!userlist", aliases: ["users", "listusers"], category: "User Management", staffOnly: true, execute: async (m, a, c) => userCommand.execute(m, ["list", ...a], c) },
  { name: "myservers", description: "List your servers", usage: "!myservers", category: "User Management", execute: async (m, a, c) => userCommand.execute(m, ["servers", m.author.id], c) },
  { name: "myvps", description: "List your VPS instances", usage: "!myvps", category: "User Management", execute: async (m, a, c) => userCommand.execute(m, ["vps", m.author.id], c) },
  { name: "myresources", description: "View your resource usage", usage: "!myresources", aliases: ["resources"], category: "User Management", execute: async (m, a, c) => userCommand.execute(m, ["resources"], c) },
  { name: "link", description: "Link your panel account", usage: "!link <panelEmail> [pterodactylId]", category: "User Management", execute: async (m, a, c) => userCommand.execute(m, ["link", ...a], c) },
  { name: "unlink", description: "Unlink your panel account", usage: "!unlink", category: "User Management", execute: async (m, a, c) => userCommand.execute(m, ["unlink", ...a], c) },
  { name: "lookup", description: "Search for users", usage: "!lookup <query>", category: "User Management", staffOnly: true, execute: async (m, a, c) => userCommand.execute(m, ["lookup", ...a], c) },
  { name: "usernotes", description: "View/set user notes", usage: "!usernotes <@mention> [notes]", category: "User Management", staffOnly: true, execute: async (m, a, c) => userCommand.execute(m, ["notes", ...a], c) },
  { name: "userstats", description: "User statistics", usage: "!userstats", category: "User Management", staffOnly: true, execute: async (m, a, c) => userCommand.execute(m, ["stats", ...a], c) },
  { name: "purgeuser", description: "Purge a user and all their data", usage: "!purgeuser <@mention>", category: "User Management", adminOnly: true, execute: async (m, a, c) => userCommand.execute(m, ["purge", ...a], c) },
];

export default userCommands;
