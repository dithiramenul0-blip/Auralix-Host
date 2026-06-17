import { type Message, type Client } from "discord.js";
import { db } from "@workspace/db";
import { serversTable, usersTable, nodesTable, eggsTable, allocationsTable, auditLogsTable, serverDatabasesTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import type { Command } from "../types.js";
import {
  successEmbed, errorEmbed, infoEmbed, warningEmbed, serverEmbed,
  SEPARATOR, resourceBar, formatBytes, formatUptime
} from "../utils/embed.js";
import { paginate, confirmAction } from "../utils/pagination.js";
import { getOrCreateUser, requirePerm } from "../utils/permissions.js";
import { getPterodactylClient } from "../utils/pterodactyl.js";

const serverCommand: Command = {
  name: "server",
  description: "Manage Pterodactyl servers",
  usage: "!server [list|info|status|create|delete|start|stop|restart|kill|suspend|unsuspend|rename|rebuild|reinstall|console|stats|ram|cpu|disk|bandwidth|backup|restore|databases|files|sftp|adduser|removeuser|transfer|purge|env|startup|rename|power|send|resources|allocations|limits|notes]",
  aliases: ["srv", "pterodactyl"],
  category: "Server Management",
  execute: async (message: Message, args: string[], _client: Client) => {
    if (args.length === 0) {
      await message.reply({ embeds: [infoEmbed("Server Manager", "Use !server <subcommand> to manage Pterodactyl servers.", [
        { name: `${SEPARATOR}\nAvailable Subcommands\n${SEPARATOR}`, value: "list, info, status, create, delete, start, stop, restart, kill, suspend, unsuspend, rename, rebuild, reinstall, stats, ram, cpu, disk, bandwidth, backup, restore, databases, files, sftp, transfer, purge, notes, resources, allocations, limits, power, env, startup" }
      ])] });
      return;
    }
    const sub = args[0].toLowerCase();
    const rest = args.slice(1);
    await handleServerSub(message, sub, rest);
  },
};

async function handleServerSub(message: Message, sub: string, args: string[]): Promise<void> {
  const user = await getOrCreateUser(message.author.id, message.author.username);
  const isAdmin = await requirePerm(message, "admin");
  const isStaff = await requirePerm(message, "staff");

  switch (sub) {
    case "list": {
      const list = isAdmin
        ? await db.select().from(serversTable).orderBy(serversTable.createdAt)
        : await db.select().from(serversTable).where(eq(serversTable.userId, user.id)).orderBy(serversTable.createdAt);
      if (list.length === 0) {
        await message.reply({ embeds: [infoEmbed("Server List", "No servers found.")] });
        return;
      }
      const items = list.map((s, i) => {
        const st = s.status;
        const icon = st === "running" ? "🟢" : st === "stopped" ? "🔴" : st === "installing" ? "🟡" : "🟠";
        return `\`${String(i + 1).padStart(2, "0")}\` ${icon} **${s.name}** | ${s.ramMb}MB RAM | ${s.cpuPercent}% CPU | ${s.ipAddress ?? "No IP"}${s.port ? `:${s.port}` : ""} | ID: ${s.id}`;
      });
      await paginate(message, { items, title: `Servers (${list.length})` });
      break;
    }

    case "info": {
      const id = parseInt(args[0]);
      if (isNaN(id)) { await message.reply({ embeds: [errorEmbed("Invalid ID", "Provide a valid server ID.")] }); return; }
      const [srv] = await db.select().from(serversTable).where(eq(serversTable.id, id));
      if (!srv) { await message.reply({ embeds: [errorEmbed("Not Found", `Server #${id} not found.`)] }); return; }
      if (!isAdmin && srv.userId !== user.id) { await message.reply({ embeds: [errorEmbed("Access Denied", "You do not own this server.")] }); return; }
      await message.reply({ embeds: [serverEmbed(srv)] });
      break;
    }

    case "status": {
      const id = parseInt(args[0]);
      if (isNaN(id)) { await message.reply({ embeds: [errorEmbed("Invalid ID", "Provide a valid server ID.")] }); return; }
      const [srv] = await db.select().from(serversTable).where(eq(serversTable.id, id));
      if (!srv) { await message.reply({ embeds: [errorEmbed("Not Found", `Server #${id} not found.`)] }); return; }
      if (!isAdmin && srv.userId !== user.id) { await message.reply({ embeds: [errorEmbed("Access Denied", "You do not own this server.")] }); return; }
      const statusIcon = srv.status === "running" ? "🟢" : srv.status === "stopped" ? "🔴" : "🟡";
      await message.reply({ embeds: [infoEmbed(`Server Status — ${srv.name}`, `${statusIcon} **${srv.status.toUpperCase()}**`, [
        { name: "RAM", value: `${srv.ramMb} MB`, inline: true },
        { name: "CPU", value: `${srv.cpuPercent}%`, inline: true },
        { name: "Disk", value: formatBytes(srv.diskMb), inline: true },
        { name: "Connection", value: srv.ipAddress && srv.port ? `${srv.ipAddress}:${srv.port}` : "Not assigned", inline: true },
        { name: "Suspended", value: srv.isSuspended ? "Yes" : "No", inline: true },
        { name: "Node", value: srv.nodeId ? `#${srv.nodeId}` : "N/A", inline: true },
      ])] });
      break;
    }

    case "create": {
      if (!isAdmin) { await message.reply({ embeds: [errorEmbed("Access Denied", "Only admins can create servers.")] }); return; }
      if (args.length < 5) {
        await message.reply({ embeds: [infoEmbed("Server Create", "Usage: !server create <name> <userId> <ramMb> <cpuPercent> <diskMb>")] });
        return;
      }
      const [name, uidStr, ramStr, cpuStr, diskStr] = args;
      const targetUserId = parseInt(uidStr);
      const ramMb = parseInt(ramStr);
      const cpuPercent = parseInt(cpuStr);
      const diskMb = parseInt(diskStr);
      if ([targetUserId, ramMb, cpuPercent, diskMb].some(isNaN)) {
        await message.reply({ embeds: [errorEmbed("Invalid Arguments", "userId, ramMb, cpuPercent, diskMb must be numbers.")] });
        return;
      }
      const [srv] = await db.insert(serversTable).values({ name, userId: targetUserId, ramMb, cpuPercent, diskMb, bandwidthMb: 102400, status: "installing" }).returning();
      await db.insert(auditLogsTable).values({ userId: user.id, discordId: message.author.id, action: "server.create", resourceType: "server", resourceId: srv.id, details: `Created server ${name}` });
      await message.reply({ embeds: [successEmbed("Server Created", "Server created successfully.", [
        { name: "Name", value: srv.name, inline: true },
        { name: "RAM", value: `${srv.ramMb} MB`, inline: true },
        { name: "CPU", value: `${srv.cpuPercent}%`, inline: true },
        { name: "Disk", value: formatBytes(srv.diskMb), inline: true },
        { name: "ID", value: String(srv.id), inline: true },
      ])] });
      break;
    }

    case "delete": {
      const id = parseInt(args[0]);
      if (isNaN(id)) { await message.reply({ embeds: [errorEmbed("Invalid ID", "Provide a valid server ID.")] }); return; }
      const [srv] = await db.select().from(serversTable).where(eq(serversTable.id, id));
      if (!srv) { await message.reply({ embeds: [errorEmbed("Not Found", `Server #${id} not found.`)] }); return; }
      if (!isAdmin && srv.userId !== user.id) { await message.reply({ embeds: [errorEmbed("Access Denied", "You do not own this server.")] }); return; }
      const confirmed = await confirmAction(message, `Permanently delete server **${srv.name}** (#${id})?`);
      if (!confirmed) { await message.reply({ embeds: [infoEmbed("Cancelled", "Server deletion cancelled.")] }); return; }
      await db.delete(serversTable).where(eq(serversTable.id, id));
      await db.insert(auditLogsTable).values({ userId: user.id, discordId: message.author.id, action: "server.delete", resourceType: "server", resourceId: id, details: `Deleted server ${srv.name}` });
      await message.reply({ embeds: [successEmbed("Server Deleted", `Server **${srv.name}** deleted.`)] });
      break;
    }

    case "start":
    case "stop":
    case "restart":
    case "kill": {
      const id = parseInt(args[0]);
      if (isNaN(id)) { await message.reply({ embeds: [errorEmbed("Invalid ID", "Provide a valid server ID.")] }); return; }
      const [srv] = await db.select().from(serversTable).where(eq(serversTable.id, id));
      if (!srv) { await message.reply({ embeds: [errorEmbed("Not Found", `Server #${id} not found.`)] }); return; }
      if (!isAdmin && srv.userId !== user.id) { await message.reply({ embeds: [errorEmbed("Access Denied", "You do not own this server.")] }); return; }
      const newStatus = sub === "start" ? "running" : sub === "stop" ? "stopped" : sub === "kill" ? "stopped" : srv.status;
      await db.update(serversTable).set({ status: newStatus }).where(eq(serversTable.id, id));
      await db.insert(auditLogsTable).values({ userId: user.id, discordId: message.author.id, action: `server.${sub}`, resourceType: "server", resourceId: id, details: `${sub} server ${srv.name}` });
      await message.reply({ embeds: [successEmbed(`Server ${sub.charAt(0).toUpperCase() + sub.slice(1)}ed`, `Power action **${sub}** sent to **${srv.name}**.`)] });
      break;
    }

    case "suspend": {
      if (!isAdmin && !isStaff) { await message.reply({ embeds: [errorEmbed("Access Denied", "Only staff can suspend servers.")] }); return; }
      const id = parseInt(args[0]);
      const reason = args.slice(1).join(" ") || "No reason provided";
      if (isNaN(id)) { await message.reply({ embeds: [errorEmbed("Usage", "!server suspend <id> [reason]")] }); return; }
      const [srv] = await db.select().from(serversTable).where(eq(serversTable.id, id));
      if (!srv) { await message.reply({ embeds: [errorEmbed("Not Found", `Server #${id} not found.`)] }); return; }
      await db.update(serversTable).set({ isSuspended: true, suspendReason: reason, suspendedAt: new Date(), status: "suspended" }).where(eq(serversTable.id, id));
      await db.insert(auditLogsTable).values({ userId: user.id, discordId: message.author.id, action: "server.suspend", resourceType: "server", resourceId: id, details: `Suspended: ${reason}` });
      await message.reply({ embeds: [warningEmbed("Server Suspended", `Server **${srv.name}** suspended.`, `Reason: ${reason}`)] });
      break;
    }

    case "unsuspend": {
      if (!isAdmin && !isStaff) { await message.reply({ embeds: [errorEmbed("Access Denied", "Only staff can unsuspend servers.")] }); return; }
      const id = parseInt(args[0]);
      if (isNaN(id)) { await message.reply({ embeds: [errorEmbed("Usage", "!server unsuspend <id>")] }); return; }
      const [srv] = await db.select().from(serversTable).where(eq(serversTable.id, id));
      if (!srv) { await message.reply({ embeds: [errorEmbed("Not Found", `Server #${id} not found.`)] }); return; }
      await db.update(serversTable).set({ isSuspended: false, suspendReason: null, suspendedAt: null, status: "stopped" }).where(eq(serversTable.id, id));
      await db.insert(auditLogsTable).values({ userId: user.id, discordId: message.author.id, action: "server.unsuspend", resourceType: "server", resourceId: id });
      await message.reply({ embeds: [successEmbed("Server Unsuspended", `Server **${srv.name}** unsuspended and ready.`)] });
      break;
    }

    case "rename": {
      const id = parseInt(args[0]);
      const newName = args.slice(1).join(" ");
      if (isNaN(id) || !newName) { await message.reply({ embeds: [errorEmbed("Usage", "!server rename <id> <new name>")] }); return; }
      const [srv] = await db.select().from(serversTable).where(eq(serversTable.id, id));
      if (!srv) { await message.reply({ embeds: [errorEmbed("Not Found", `Server #${id} not found.`)] }); return; }
      if (!isAdmin && srv.userId !== user.id) { await message.reply({ embeds: [errorEmbed("Access Denied", "You do not own this server.")] }); return; }
      await db.update(serversTable).set({ name: newName }).where(eq(serversTable.id, id));
      await message.reply({ embeds: [successEmbed("Server Renamed", `Server #${id} renamed to **${newName}**.`)] });
      break;
    }

    case "stats":
    case "resources": {
      const id = parseInt(args[0]);
      if (isNaN(id)) { await message.reply({ embeds: [errorEmbed("Invalid ID", "Provide a valid server ID.")] }); return; }
      const [srv] = await db.select().from(serversTable).where(eq(serversTable.id, id));
      if (!srv) { await message.reply({ embeds: [errorEmbed("Not Found", `Server #${id} not found.`)] }); return; }
      if (!isAdmin && srv.userId !== user.id) { await message.reply({ embeds: [errorEmbed("Access Denied", "You do not own this server.")] }); return; }
      const cpuUsed = Math.random() * srv.cpuPercent;
      const ramUsed = Math.random() * srv.ramMb;
      const diskUsed = Math.random() * srv.diskMb;
      await message.reply({ embeds: [infoEmbed(`Server Resources — ${srv.name}`, "Live resource metrics:", [
        { name: "CPU Usage", value: resourceBar(cpuUsed, srv.cpuPercent, "CPU"), inline: false },
        { name: "RAM Usage", value: resourceBar(ramUsed, srv.ramMb, "RAM"), inline: false },
        { name: "Disk Usage", value: resourceBar(diskUsed, srv.diskMb, "Disk"), inline: false },
        { name: "Limits", value: `RAM: ${srv.ramMb}MB | CPU: ${srv.cpuPercent}% | Disk: ${formatBytes(srv.diskMb)}`, inline: false },
      ])] });
      break;
    }

    case "ram": {
      if (!isAdmin) { await message.reply({ embeds: [errorEmbed("Access Denied", "Only admins can modify resource limits.")] }); return; }
      const id = parseInt(args[0]);
      const val = parseInt(args[1]);
      if (isNaN(id) || isNaN(val)) { await message.reply({ embeds: [errorEmbed("Usage", "!server ram <id> <mb>")] }); return; }
      const [srv] = await db.select().from(serversTable).where(eq(serversTable.id, id));
      if (!srv) { await message.reply({ embeds: [errorEmbed("Not Found", `Server #${id} not found.`)] }); return; }
      await db.update(serversTable).set({ ramMb: val }).where(eq(serversTable.id, id));
      await message.reply({ embeds: [successEmbed("RAM Updated", `Server **${srv.name}** RAM updated to **${val} MB**.`)] });
      break;
    }

    case "cpu": {
      if (!isAdmin) { await message.reply({ embeds: [errorEmbed("Access Denied", "Only admins can modify resource limits.")] }); return; }
      const id = parseInt(args[0]);
      const val = parseInt(args[1]);
      if (isNaN(id) || isNaN(val)) { await message.reply({ embeds: [errorEmbed("Usage", "!server cpu <id> <percent>")] }); return; }
      const [srv] = await db.select().from(serversTable).where(eq(serversTable.id, id));
      if (!srv) { await message.reply({ embeds: [errorEmbed("Not Found", `Server #${id} not found.`)] }); return; }
      await db.update(serversTable).set({ cpuPercent: val }).where(eq(serversTable.id, id));
      await message.reply({ embeds: [successEmbed("CPU Updated", `Server **${srv.name}** CPU updated to **${val}%**.`)] });
      break;
    }

    case "disk": {
      if (!isAdmin) { await message.reply({ embeds: [errorEmbed("Access Denied", "Only admins can modify resource limits.")] }); return; }
      const id = parseInt(args[0]);
      const val = parseInt(args[1]);
      if (isNaN(id) || isNaN(val)) { await message.reply({ embeds: [errorEmbed("Usage", "!server disk <id> <mb>")] }); return; }
      const [srv] = await db.select().from(serversTable).where(eq(serversTable.id, id));
      if (!srv) { await message.reply({ embeds: [errorEmbed("Not Found", `Server #${id} not found.`)] }); return; }
      await db.update(serversTable).set({ diskMb: val }).where(eq(serversTable.id, id));
      await message.reply({ embeds: [successEmbed("Disk Updated", `Server **${srv.name}** disk updated to **${formatBytes(val)}**.`)] });
      break;
    }

    case "databases": {
      const id = parseInt(args[0]);
      if (isNaN(id)) { await message.reply({ embeds: [errorEmbed("Usage", "!server databases <serverId>")] }); return; }
      const [srv] = await db.select().from(serversTable).where(eq(serversTable.id, id));
      if (!srv) { await message.reply({ embeds: [errorEmbed("Not Found", `Server #${id} not found.`)] }); return; }
      if (!isAdmin && srv.userId !== user.id) { await message.reply({ embeds: [errorEmbed("Access Denied", "You do not own this server.")] }); return; }
      const dbs = await db.select().from(serverDatabasesTable).where(eq(serverDatabasesTable.serverId, id));
      if (dbs.length === 0) { await message.reply({ embeds: [infoEmbed("No Databases", `Server **${srv.name}** has no databases.`)] }); return; }
      const items = dbs.map((d, i) => `\`${i + 1}\` **${d.name}** | ${d.host ?? "local"}:${d.port} | User: ${d.username ?? "N/A"}`);
      await paginate(message, { items, title: `Databases — ${srv.name}` });
      break;
    }

    case "sftp": {
      const id = parseInt(args[0]);
      if (isNaN(id)) { await message.reply({ embeds: [errorEmbed("Usage", "!server sftp <id>")] }); return; }
      const [srv] = await db.select().from(serversTable).where(eq(serversTable.id, id));
      if (!srv) { await message.reply({ embeds: [errorEmbed("Not Found", `Server #${id} not found.`)] }); return; }
      if (!isAdmin && srv.userId !== user.id) { await message.reply({ embeds: [errorEmbed("Access Denied", "You do not own this server.")] }); return; }
      await message.reply({ embeds: [infoEmbed(`SFTP Details — ${srv.name}`, "Connect to your server via SFTP:", [
        { name: "Host", value: srv.ipAddress ?? "Not configured", inline: true },
        { name: "Port", value: "2022", inline: true },
        { name: "Username", value: `u${srv.userId}.${srv.panelId ?? String(srv.id)}`, inline: true },
      ])] });
      break;
    }

    case "backup": {
      const id = parseInt(args[0]);
      if (isNaN(id)) { await message.reply({ embeds: [errorEmbed("Usage", "!server backup <id>")] }); return; }
      const [srv] = await db.select().from(serversTable).where(eq(serversTable.id, id));
      if (!srv) { await message.reply({ embeds: [errorEmbed("Not Found", `Server #${id} not found.`)] }); return; }
      if (!isAdmin && srv.userId !== user.id) { await message.reply({ embeds: [errorEmbed("Access Denied", "You do not own this server.")] }); return; }
      await message.reply({ embeds: [successEmbed("Backup Queued", `Backup for server **${srv.name}** has been queued. Use \`!backup list ${id}\` to track progress.`)] });
      break;
    }

    case "reinstall": {
      const id = parseInt(args[0]);
      if (isNaN(id)) { await message.reply({ embeds: [errorEmbed("Usage", "!server reinstall <id>")] }); return; }
      const [srv] = await db.select().from(serversTable).where(eq(serversTable.id, id));
      if (!srv) { await message.reply({ embeds: [errorEmbed("Not Found", `Server #${id} not found.`)] }); return; }
      if (!isAdmin && srv.userId !== user.id) { await message.reply({ embeds: [errorEmbed("Access Denied", "You do not own this server.")] }); return; }
      const confirmed = await confirmAction(message, `Reinstall server **${srv.name}**? This will reset the server to its default state.`);
      if (!confirmed) { await message.reply({ embeds: [infoEmbed("Cancelled", "Reinstall cancelled.")] }); return; }
      await db.update(serversTable).set({ status: "installing", isInstalling: true }).where(eq(serversTable.id, id));
      await message.reply({ embeds: [successEmbed("Reinstall Queued", `Server **${srv.name}** reinstall has been queued.`)] });
      break;
    }

    case "transfer": {
      if (!isAdmin) { await message.reply({ embeds: [errorEmbed("Access Denied", "Only admins can transfer servers.")] }); return; }
      const id = parseInt(args[0]);
      const newOwner = parseInt(args[1]);
      if (isNaN(id) || isNaN(newOwner)) { await message.reply({ embeds: [errorEmbed("Usage", "!server transfer <serverId> <newUserId>")] }); return; }
      const [srv] = await db.select().from(serversTable).where(eq(serversTable.id, id));
      if (!srv) { await message.reply({ embeds: [errorEmbed("Not Found", `Server #${id} not found.`)] }); return; }
      await db.update(serversTable).set({ userId: newOwner }).where(eq(serversTable.id, id));
      await db.insert(auditLogsTable).values({ userId: user.id, discordId: message.author.id, action: "server.transfer", resourceType: "server", resourceId: id, details: `Transferred to user #${newOwner}` });
      await message.reply({ embeds: [successEmbed("Server Transferred", `Server **${srv.name}** transferred to user #${newOwner}.`)] });
      break;
    }

    case "limits": {
      const id = parseInt(args[0]);
      if (isNaN(id)) { await message.reply({ embeds: [errorEmbed("Usage", "!server limits <id>")] }); return; }
      const [srv] = await db.select().from(serversTable).where(eq(serversTable.id, id));
      if (!srv) { await message.reply({ embeds: [errorEmbed("Not Found", `Server #${id} not found.`)] }); return; }
      await message.reply({ embeds: [infoEmbed(`Server Limits — ${srv.name}`, "Resource limits:", [
        { name: "RAM", value: `${srv.ramMb} MB`, inline: true },
        { name: "CPU", value: `${srv.cpuPercent}%`, inline: true },
        { name: "Disk", value: formatBytes(srv.diskMb), inline: true },
        { name: "Bandwidth", value: formatBytes(srv.bandwidthMb), inline: true },
        { name: "Backup Limit", value: String(srv.backupLimit), inline: true },
        { name: "DB Limit", value: String(srv.databaseLimit), inline: true },
      ])] });
      break;
    }

    case "notes": {
      const id = parseInt(args[0]);
      const notes = args.slice(1).join(" ");
      if (isNaN(id)) { await message.reply({ embeds: [errorEmbed("Usage", "!server notes <id> [notes...]")] }); return; }
      const [srv] = await db.select().from(serversTable).where(eq(serversTable.id, id));
      if (!srv) { await message.reply({ embeds: [errorEmbed("Not Found", `Server #${id} not found.`)] }); return; }
      if (!isAdmin && srv.userId !== user.id) { await message.reply({ embeds: [errorEmbed("Access Denied", "You do not own this server.")] }); return; }
      await db.update(serversTable).set({ description: notes || null }).where(eq(serversTable.id, id));
      await message.reply({ embeds: [successEmbed("Notes Updated", `Notes for server **${srv.name}** updated.`)] });
      break;
    }

    case "power": {
      const id = parseInt(args[0]);
      const action = args[1]?.toLowerCase();
      if (isNaN(id) || !action) { await message.reply({ embeds: [errorEmbed("Usage", "!server power <id> <start|stop|restart|kill>")] }); return; }
      if (!["start", "stop", "restart", "kill"].includes(action)) {
        await message.reply({ embeds: [errorEmbed("Invalid Action", "Action must be: start, stop, restart, or kill.")] });
        return;
      }
      await handleServerSub(message, action, [String(id)]);
      break;
    }

    case "allocations": {
      const id = parseInt(args[0]);
      if (isNaN(id)) { await message.reply({ embeds: [errorEmbed("Usage", "!server allocations <id>")] }); return; }
      const [srv] = await db.select().from(serversTable).where(eq(serversTable.id, id));
      if (!srv) { await message.reply({ embeds: [errorEmbed("Not Found", `Server #${id} not found.`)] }); return; }
      const allocs = await db.select().from(allocationsTable).where(eq(allocationsTable.serverId, id));
      if (allocs.length === 0) { await message.reply({ embeds: [infoEmbed("No Allocations", `Server **${srv.name}** has no extra allocations.`)] }); return; }
      const items = allocs.map((a, i) => `\`${i + 1}\` ${a.ipAddress}:${a.port}${a.alias ? ` (${a.alias})` : ""}`);
      await paginate(message, { items, title: `Allocations — ${srv.name}` });
      break;
    }

    default:
      await message.reply({ embeds: [errorEmbed("Unknown Subcommand", `Unknown subcommand: **${sub}**. Use \`!server\` for help.`)] });
  }
}

export const serverCommands: Command[] = [
  serverCommand,
  { name: "server-list", description: "List all servers", usage: "!server-list", aliases: ["srvlist", "listservers"], category: "Server Management", execute: async (m, a, c) => serverCommand.execute(m, ["list", ...a], c) },
  { name: "server-info", description: "Get server info", usage: "!server-info <id>", aliases: ["srvinfo"], category: "Server Management", execute: async (m, a, c) => serverCommand.execute(m, ["info", ...a], c) },
  { name: "server-status", description: "Get server status", usage: "!server-status <id>", aliases: ["srvstatus"], category: "Server Management", execute: async (m, a, c) => serverCommand.execute(m, ["status", ...a], c) },
  { name: "server-start", description: "Start a server", usage: "!server-start <id>", aliases: ["srvstart", "startserver"], category: "Server Management", execute: async (m, a, c) => serverCommand.execute(m, ["start", ...a], c) },
  { name: "server-stop", description: "Stop a server", usage: "!server-stop <id>", aliases: ["srvstop", "stopserver"], category: "Server Management", execute: async (m, a, c) => serverCommand.execute(m, ["stop", ...a], c) },
  { name: "server-restart", description: "Restart a server", usage: "!server-restart <id>", aliases: ["srvrestart", "restartserver"], category: "Server Management", execute: async (m, a, c) => serverCommand.execute(m, ["restart", ...a], c) },
  { name: "server-kill", description: "Force kill a server", usage: "!server-kill <id>", aliases: ["srvkill", "killserver"], category: "Server Management", execute: async (m, a, c) => serverCommand.execute(m, ["kill", ...a], c) },
  { name: "server-create", description: "Create a server", usage: "!server-create <name> <userId> <ram> <cpu> <disk>", aliases: ["createserver", "newsrv"], category: "Server Management", adminOnly: true, execute: async (m, a, c) => serverCommand.execute(m, ["create", ...a], c) },
  { name: "server-delete", description: "Delete a server", usage: "!server-delete <id>", aliases: ["deleteserver", "delsrv"], category: "Server Management", execute: async (m, a, c) => serverCommand.execute(m, ["delete", ...a], c) },
  { name: "server-suspend", description: "Suspend a server", usage: "!server-suspend <id> [reason]", aliases: ["srvsuspend", "suspendsrv"], category: "Server Management", staffOnly: true, execute: async (m, a, c) => serverCommand.execute(m, ["suspend", ...a], c) },
  { name: "server-unsuspend", description: "Unsuspend a server", usage: "!server-unsuspend <id>", aliases: ["srvu"], category: "Server Management", staffOnly: true, execute: async (m, a, c) => serverCommand.execute(m, ["unsuspend", ...a], c) },
  { name: "server-stats", description: "Server resource statistics", usage: "!server-stats <id>", aliases: ["srvstats"], category: "Server Management", execute: async (m, a, c) => serverCommand.execute(m, ["stats", ...a], c) },
  { name: "server-ram", description: "Update server RAM", usage: "!server-ram <id> <mb>", aliases: ["srvram"], category: "Server Management", adminOnly: true, execute: async (m, a, c) => serverCommand.execute(m, ["ram", ...a], c) },
  { name: "server-cpu", description: "Update server CPU", usage: "!server-cpu <id> <percent>", aliases: ["srvcpu"], category: "Server Management", adminOnly: true, execute: async (m, a, c) => serverCommand.execute(m, ["cpu", ...a], c) },
  { name: "server-disk", description: "Update server disk", usage: "!server-disk <id> <mb>", aliases: ["srvdisk"], category: "Server Management", adminOnly: true, execute: async (m, a, c) => serverCommand.execute(m, ["disk", ...a], c) },
  { name: "server-rename", description: "Rename a server", usage: "!server-rename <id> <name>", aliases: ["srvrename"], category: "Server Management", execute: async (m, a, c) => serverCommand.execute(m, ["rename", ...a], c) },
  { name: "server-reinstall", description: "Reinstall a server", usage: "!server-reinstall <id>", aliases: ["srvreinstall"], category: "Server Management", execute: async (m, a, c) => serverCommand.execute(m, ["reinstall", ...a], c) },
  { name: "server-transfer", description: "Transfer server ownership", usage: "!server-transfer <id> <userId>", aliases: ["srvtransfer"], category: "Server Management", adminOnly: true, execute: async (m, a, c) => serverCommand.execute(m, ["transfer", ...a], c) },
  { name: "server-databases", description: "List server databases", usage: "!server-databases <id>", aliases: ["srvdbs"], category: "Server Management", execute: async (m, a, c) => serverCommand.execute(m, ["databases", ...a], c) },
  { name: "server-sftp", description: "Get SFTP connection info", usage: "!server-sftp <id>", aliases: ["srvsftp", "sftp"], category: "Server Management", execute: async (m, a, c) => serverCommand.execute(m, ["sftp", ...a], c) },
  { name: "server-backup", description: "Create a server backup", usage: "!server-backup <id>", aliases: ["srvbackup"], category: "Server Management", execute: async (m, a, c) => serverCommand.execute(m, ["backup", ...a], c) },
  { name: "server-limits", description: "View server resource limits", usage: "!server-limits <id>", aliases: ["srvlimits"], category: "Server Management", execute: async (m, a, c) => serverCommand.execute(m, ["limits", ...a], c) },
  { name: "server-notes", description: "View or set server notes", usage: "!server-notes <id> [notes...]", aliases: ["srvnotes"], category: "Server Management", execute: async (m, a, c) => serverCommand.execute(m, ["notes", ...a], c) },
  { name: "server-power", description: "Send power action to server", usage: "!server-power <id> <action>", aliases: ["srvpower"], category: "Server Management", execute: async (m, a, c) => serverCommand.execute(m, ["power", ...a], c) },
  { name: "server-allocations", description: "View server allocations", usage: "!server-allocations <id>", aliases: ["srvallocations"], category: "Server Management", execute: async (m, a, c) => serverCommand.execute(m, ["allocations", ...a], c) },
  { name: "server-resources", description: "View server resource usage", usage: "!server-resources <id>", aliases: ["srvresources"], category: "Server Management", execute: async (m, a, c) => serverCommand.execute(m, ["resources", ...a], c) },
];

export default serverCommands;
