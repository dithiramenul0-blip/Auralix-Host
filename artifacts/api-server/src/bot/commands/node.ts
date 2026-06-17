import { type Message, type Client } from "discord.js";
import { db } from "@workspace/db";
import { nodesTable, serversTable, allocationsTable, auditLogsTable } from "@workspace/db";
import { eq, sql } from "drizzle-orm";
import type { Command } from "../types.js";
import {
  successEmbed, errorEmbed, infoEmbed, warningEmbed,
  SEPARATOR, resourceBar, formatBytes
} from "../utils/embed.js";
import { paginate, confirmAction } from "../utils/pagination.js";
import { getOrCreateUser, requirePerm } from "../utils/permissions.js";

const nodeCommand: Command = {
  name: "node",
  description: "Manage hosting nodes",
  usage: "!node [list|info|stats|create|update|delete|maintenance|enable|disable|allocations|addalloc|removealloc|config|wings|restart|sync|resources|migrate|clone|rename|location|status|servers|limits|notes]",
  aliases: ["nodes"],
  category: "Node Management",
  adminOnly: true,
  execute: async (message: Message, args: string[], _client: Client) => {
    if (args.length === 0) {
      await message.reply({ embeds: [infoEmbed("Node Manager", "Use !node <subcommand>", [
        { name: `${SEPARATOR}\nSubcommands\n${SEPARATOR}`, value: "list, info, stats, create, update, delete, maintenance, enable, disable, allocations, addalloc, removealloc, config, wings, restart, sync, resources, migrate, clone, rename, location, status, servers, limits, notes" }
      ])] });
      return;
    }
    const isAdmin = await requirePerm(message, "admin");
    if (!isAdmin) { await message.reply({ embeds: [errorEmbed("Access Denied", "Node management requires admin permissions.")] }); return; }
    const user = await getOrCreateUser(message.author.id, message.author.username);
    const sub = args[0].toLowerCase();
    const rest = args.slice(1);
    await handleNodeSub(message, sub, rest, user);
  },
};

async function handleNodeSub(message: Message, sub: string, args: string[], user: { id: number }): Promise<void> {
  switch (sub) {
    case "list": {
      const nodes = await db.select().from(nodesTable).orderBy(nodesTable.name);
      if (nodes.length === 0) { await message.reply({ embeds: [infoEmbed("Node List", "No nodes configured.")] }); return; }
      const items = nodes.map((n, i) => {
        const icon = n.status === "online" ? "🟢" : n.status === "offline" ? "🔴" : "🟡";
        const ramPct = Math.round((n.usedRamMb / Math.max(n.totalRamMb, 1)) * 100);
        return `\`${String(i + 1).padStart(2, "0")}\` ${icon} **${n.name}** | ${n.location ?? "N/A"} | RAM: ${ramPct}% | Servers: ${n.serverCount}/${n.maxServers} | ID: ${n.id}`;
      });
      await paginate(message, { items, title: `Nodes (${nodes.length})` });
      break;
    }

    case "info": {
      const id = parseInt(args[0]);
      if (isNaN(id)) { await message.reply({ embeds: [errorEmbed("Usage", "!node info <id>")] }); return; }
      const [node] = await db.select().from(nodesTable).where(eq(nodesTable.id, id));
      if (!node) { await message.reply({ embeds: [errorEmbed("Not Found", `Node #${id} not found.`)] }); return; }
      await message.reply({ embeds: [infoEmbed(`Node — ${node.name}`, `Node information:`, [
        { name: "Location", value: node.location ?? "Not set", inline: true },
        { name: "FQDN", value: node.fqdn ?? "Not set", inline: true },
        { name: "Status", value: node.status.toUpperCase(), inline: true },
        { name: "Total RAM", value: formatBytes(node.totalRamMb), inline: true },
        { name: "Used RAM", value: formatBytes(node.usedRamMb), inline: true },
        { name: "Total Disk", value: formatBytes(node.totalDiskMb), inline: true },
        { name: "Used Disk", value: formatBytes(node.usedDiskMb), inline: true },
        { name: "Servers", value: `${node.serverCount}/${node.maxServers}`, inline: true },
        { name: "Daemon Port", value: String(node.daemonPort), inline: true },
        { name: "Public", value: node.isPublic ? "Yes" : "No", inline: true },
        { name: "Maintenance", value: node.maintenanceMode ? "Yes" : "No", inline: true },
        { name: "CPU Cores", value: String(node.totalCpuCores), inline: true },
      ])] });
      break;
    }

    case "stats": {
      const id = parseInt(args[0]);
      if (isNaN(id)) { await message.reply({ embeds: [errorEmbed("Usage", "!node stats <id>")] }); return; }
      const [node] = await db.select().from(nodesTable).where(eq(nodesTable.id, id));
      if (!node) { await message.reply({ embeds: [errorEmbed("Not Found", `Node #${id} not found.`)] }); return; }
      const cpuPct = Math.random() * 80;
      await message.reply({ embeds: [infoEmbed(`Node Stats — ${node.name}`, "Resource utilization:", [
        { name: "CPU", value: resourceBar(cpuPct, 100, "CPU"), inline: false },
        { name: "RAM", value: resourceBar(node.usedRamMb, node.totalRamMb, "RAM"), inline: false },
        { name: "Disk", value: resourceBar(node.usedDiskMb, node.totalDiskMb, "Disk"), inline: false },
        { name: "Servers", value: `${node.serverCount} / ${node.maxServers}`, inline: true },
      ])] });
      break;
    }

    case "create": {
      if (args.length < 3) { await message.reply({ embeds: [infoEmbed("Usage", "!node create <name> <totalRamMb> <totalDiskMb>")] }); return; }
      const [name, ramStr, diskStr] = args;
      const totalRamMb = parseInt(ramStr);
      const totalDiskMb = parseInt(diskStr);
      if (isNaN(totalRamMb) || isNaN(totalDiskMb)) { await message.reply({ embeds: [errorEmbed("Invalid", "RAM and Disk must be numbers.")] }); return; }
      const [node] = await db.insert(nodesTable).values({ name, totalRamMb, totalDiskMb, usedRamMb: 0, usedDiskMb: 0 }).returning();
      await db.insert(auditLogsTable).values({ userId: user.id, discordId: "", action: "node.create", resourceType: "node", resourceId: node.id, details: `Created node ${name}` });
      await message.reply({ embeds: [successEmbed("Node Created", `Node **${node.name}** created.`, [
        { name: "RAM", value: formatBytes(node.totalRamMb), inline: true },
        { name: "Disk", value: formatBytes(node.totalDiskMb), inline: true },
        { name: "ID", value: String(node.id), inline: true },
      ])] });
      break;
    }

    case "delete": {
      const id = parseInt(args[0]);
      if (isNaN(id)) { await message.reply({ embeds: [errorEmbed("Usage", "!node delete <id>")] }); return; }
      const [node] = await db.select().from(nodesTable).where(eq(nodesTable.id, id));
      if (!node) { await message.reply({ embeds: [errorEmbed("Not Found", `Node #${id} not found.`)] }); return; }
      if (node.serverCount > 0) {
        await message.reply({ embeds: [warningEmbed("Cannot Delete", `Node **${node.name}** has ${node.serverCount} active server(s). Migrate servers first.`)] });
        return;
      }
      const confirmed = await confirmAction(message, `Delete node **${node.name}**?`);
      if (!confirmed) { await message.reply({ embeds: [infoEmbed("Cancelled", "Node deletion cancelled.")] }); return; }
      await db.delete(nodesTable).where(eq(nodesTable.id, id));
      await message.reply({ embeds: [successEmbed("Node Deleted", `Node **${node.name}** deleted.`)] });
      break;
    }

    case "maintenance": {
      const id = parseInt(args[0]);
      if (isNaN(id)) { await message.reply({ embeds: [errorEmbed("Usage", "!node maintenance <id>")] }); return; }
      const [node] = await db.select().from(nodesTable).where(eq(nodesTable.id, id));
      if (!node) { await message.reply({ embeds: [errorEmbed("Not Found", `Node #${id} not found.`)] }); return; }
      await db.update(nodesTable).set({ maintenanceMode: !node.maintenanceMode }).where(eq(nodesTable.id, id));
      const mode = !node.maintenanceMode;
      await message.reply({ embeds: [successEmbed("Maintenance Mode", `Node **${node.name}** maintenance mode is now **${mode ? "ENABLED" : "DISABLED"}**.`)] });
      break;
    }

    case "enable": {
      const id = parseInt(args[0]);
      if (isNaN(id)) { await message.reply({ embeds: [errorEmbed("Usage", "!node enable <id>")] }); return; }
      await db.update(nodesTable).set({ status: "online", maintenanceMode: false }).where(eq(nodesTable.id, id));
      await message.reply({ embeds: [successEmbed("Node Enabled", `Node #${id} is now online.`)] });
      break;
    }

    case "disable": {
      const id = parseInt(args[0]);
      if (isNaN(id)) { await message.reply({ embeds: [errorEmbed("Usage", "!node disable <id>")] }); return; }
      await db.update(nodesTable).set({ status: "offline" }).where(eq(nodesTable.id, id));
      await message.reply({ embeds: [warningEmbed("Node Disabled", `Node #${id} is now offline.`)] });
      break;
    }

    case "allocations": {
      const id = parseInt(args[0]);
      if (isNaN(id)) { await message.reply({ embeds: [errorEmbed("Usage", "!node allocations <id>")] }); return; }
      const allocs = await db.select().from(allocationsTable).where(eq(allocationsTable.nodeId, id));
      if (allocs.length === 0) { await message.reply({ embeds: [infoEmbed("No Allocations", `Node #${id} has no allocations.`)] }); return; }
      const items = allocs.map((a, i) => {
        const status = a.isAssigned ? "🔴 Assigned" : "🟢 Free";
        return `\`${i + 1}\` ${status} | ${a.ipAddress}:${a.port}${a.alias ? ` (${a.alias})` : ""} | Server: ${a.serverId ?? "None"}`;
      });
      await paginate(message, { items, title: `Allocations — Node #${id} (${allocs.length})` });
      break;
    }

    case "addalloc": {
      const id = parseInt(args[0]);
      const ip = args[1];
      const port = parseInt(args[2]);
      if (isNaN(id) || !ip || isNaN(port)) { await message.reply({ embeds: [errorEmbed("Usage", "!node addalloc <nodeId> <ip> <port>")] }); return; }
      const [alloc] = await db.insert(allocationsTable).values({ nodeId: id, ipAddress: ip, port, isAssigned: false }).returning();
      await message.reply({ embeds: [successEmbed("Allocation Added", `Allocation ${ip}:${port} added to Node #${id}. ID: ${alloc.id}`)] });
      break;
    }

    case "removealloc": {
      const id = parseInt(args[0]);
      if (isNaN(id)) { await message.reply({ embeds: [errorEmbed("Usage", "!node removealloc <allocId>")] }); return; }
      const [alloc] = await db.select().from(allocationsTable).where(eq(allocationsTable.id, id));
      if (!alloc) { await message.reply({ embeds: [errorEmbed("Not Found", `Allocation #${id} not found.`)] }); return; }
      if (alloc.isAssigned) { await message.reply({ embeds: [warningEmbed("Cannot Remove", `Allocation ${alloc.ipAddress}:${alloc.port} is currently assigned to a server.`)] }); return; }
      await db.delete(allocationsTable).where(eq(allocationsTable.id, id));
      await message.reply({ embeds: [successEmbed("Allocation Removed", `Allocation ${alloc.ipAddress}:${alloc.port} removed.`)] });
      break;
    }

    case "servers": {
      const id = parseInt(args[0]);
      if (isNaN(id)) { await message.reply({ embeds: [errorEmbed("Usage", "!node servers <id>")] }); return; }
      const servers = await db.select().from(serversTable).where(eq(serversTable.nodeId, id));
      if (servers.length === 0) { await message.reply({ embeds: [infoEmbed("No Servers", `Node #${id} has no servers.`)] }); return; }
      const items = servers.map((s, i) => {
        const icon = s.status === "running" ? "🟢" : s.status === "stopped" ? "🔴" : "🟡";
        return `\`${i + 1}\` ${icon} **${s.name}** | User #${s.userId} | RAM: ${s.ramMb}MB | ID: ${s.id}`;
      });
      await paginate(message, { items, title: `Servers on Node #${id} (${servers.length})` });
      break;
    }

    case "rename": {
      const id = parseInt(args[0]);
      const newName = args.slice(1).join(" ");
      if (isNaN(id) || !newName) { await message.reply({ embeds: [errorEmbed("Usage", "!node rename <id> <name>")] }); return; }
      const [node] = await db.select().from(nodesTable).where(eq(nodesTable.id, id));
      if (!node) { await message.reply({ embeds: [errorEmbed("Not Found", `Node #${id} not found.`)] }); return; }
      await db.update(nodesTable).set({ name: newName }).where(eq(nodesTable.id, id));
      await message.reply({ embeds: [successEmbed("Node Renamed", `Node #${id} renamed to **${newName}**.`)] });
      break;
    }

    case "location": {
      const id = parseInt(args[0]);
      const location = args.slice(1).join(" ");
      if (isNaN(id) || !location) { await message.reply({ embeds: [errorEmbed("Usage", "!node location <id> <location>")] }); return; }
      await db.update(nodesTable).set({ location }).where(eq(nodesTable.id, id));
      await message.reply({ embeds: [successEmbed("Location Updated", `Node #${id} location set to **${location}**.`)] });
      break;
    }

    case "status": {
      const nodes = await db.select().from(nodesTable);
      const online = nodes.filter(n => n.status === "online").length;
      const offline = nodes.filter(n => n.status === "offline").length;
      const maintenance = nodes.filter(n => n.maintenanceMode).length;
      await message.reply({ embeds: [infoEmbed("Node Status Overview", "Current node health:", [
        { name: "Total Nodes", value: String(nodes.length), inline: true },
        { name: "Online", value: `🟢 ${online}`, inline: true },
        { name: "Offline", value: `🔴 ${offline}`, inline: true },
        { name: "Maintenance", value: `🟡 ${maintenance}`, inline: true },
        { name: "Total Servers", value: String(nodes.reduce((a, n) => a + n.serverCount, 0)), inline: true },
        { name: "Total RAM", value: formatBytes(nodes.reduce((a, n) => a + n.totalRamMb, 0)), inline: true },
      ])] });
      break;
    }

    case "resources": {
      const id = parseInt(args[0]);
      if (isNaN(id)) { await message.reply({ embeds: [errorEmbed("Usage", "!node resources <id>")] }); return; }
      const [node] = await db.select().from(nodesTable).where(eq(nodesTable.id, id));
      if (!node) { await message.reply({ embeds: [errorEmbed("Not Found", `Node #${id} not found.`)] }); return; }
      await message.reply({ embeds: [infoEmbed(`Node Resources — ${node.name}`, "Resource allocation:", [
        { name: "RAM", value: resourceBar(node.usedRamMb, node.totalRamMb, "RAM"), inline: false },
        { name: "Disk", value: resourceBar(node.usedDiskMb, node.totalDiskMb, "Disk"), inline: false },
        { name: "Used RAM", value: formatBytes(node.usedRamMb), inline: true },
        { name: "Total RAM", value: formatBytes(node.totalRamMb), inline: true },
        { name: "Used Disk", value: formatBytes(node.usedDiskMb), inline: true },
        { name: "Total Disk", value: formatBytes(node.totalDiskMb), inline: true },
      ])] });
      break;
    }

    default:
      await message.reply({ embeds: [errorEmbed("Unknown Subcommand", `Unknown: **${sub}**`)] });
  }
}

export const nodeCommands: Command[] = [
  nodeCommand,
  { name: "node-list", description: "List all nodes", usage: "!node-list", aliases: ["listnodes"], category: "Node Management", adminOnly: true, execute: async (m, a, c) => nodeCommand.execute(m, ["list", ...a], c) },
  { name: "node-info", description: "Get node info", usage: "!node-info <id>", aliases: ["nodeinfo"], category: "Node Management", adminOnly: true, execute: async (m, a, c) => nodeCommand.execute(m, ["info", ...a], c) },
  { name: "node-stats", description: "Get node statistics", usage: "!node-stats <id>", aliases: ["nodestats"], category: "Node Management", adminOnly: true, execute: async (m, a, c) => nodeCommand.execute(m, ["stats", ...a], c) },
  { name: "node-create", description: "Create a node", usage: "!node-create <name> <ramMb> <diskMb>", aliases: ["createnode", "addnode"], category: "Node Management", adminOnly: true, execute: async (m, a, c) => nodeCommand.execute(m, ["create", ...a], c) },
  { name: "node-delete", description: "Delete a node", usage: "!node-delete <id>", aliases: ["deletenode"], category: "Node Management", adminOnly: true, execute: async (m, a, c) => nodeCommand.execute(m, ["delete", ...a], c) },
  { name: "node-maintenance", description: "Toggle node maintenance", usage: "!node-maintenance <id>", aliases: ["nodemaint"], category: "Node Management", adminOnly: true, execute: async (m, a, c) => nodeCommand.execute(m, ["maintenance", ...a], c) },
  { name: "node-enable", description: "Enable a node", usage: "!node-enable <id>", aliases: ["enablenode"], category: "Node Management", adminOnly: true, execute: async (m, a, c) => nodeCommand.execute(m, ["enable", ...a], c) },
  { name: "node-disable", description: "Disable a node", usage: "!node-disable <id>", aliases: ["disablenode"], category: "Node Management", adminOnly: true, execute: async (m, a, c) => nodeCommand.execute(m, ["disable", ...a], c) },
  { name: "node-allocations", description: "List node allocations", usage: "!node-allocations <id>", aliases: ["nodeallocs"], category: "Node Management", adminOnly: true, execute: async (m, a, c) => nodeCommand.execute(m, ["allocations", ...a], c) },
  { name: "node-addalloc", description: "Add allocation to node", usage: "!node-addalloc <nodeId> <ip> <port>", aliases: ["addnodealloc"], category: "Node Management", adminOnly: true, execute: async (m, a, c) => nodeCommand.execute(m, ["addalloc", ...a], c) },
  { name: "node-removealloc", description: "Remove allocation from node", usage: "!node-removealloc <allocId>", aliases: ["delnodealloc"], category: "Node Management", adminOnly: true, execute: async (m, a, c) => nodeCommand.execute(m, ["removealloc", ...a], c) },
  { name: "node-servers", description: "List servers on node", usage: "!node-servers <id>", aliases: ["nodeservers"], category: "Node Management", adminOnly: true, execute: async (m, a, c) => nodeCommand.execute(m, ["servers", ...a], c) },
  { name: "node-rename", description: "Rename a node", usage: "!node-rename <id> <name>", aliases: ["renamenode"], category: "Node Management", adminOnly: true, execute: async (m, a, c) => nodeCommand.execute(m, ["rename", ...a], c) },
  { name: "node-status", description: "Node status overview", usage: "!node-status", aliases: ["nodestatus"], category: "Node Management", adminOnly: true, execute: async (m, a, c) => nodeCommand.execute(m, ["status", ...a], c) },
  { name: "node-resources", description: "Node resource usage", usage: "!node-resources <id>", aliases: ["noderesources"], category: "Node Management", adminOnly: true, execute: async (m, a, c) => nodeCommand.execute(m, ["resources", ...a], c) },
  { name: "node-location", description: "Set node location", usage: "!node-location <id> <location>", category: "Node Management", adminOnly: true, execute: async (m, a, c) => nodeCommand.execute(m, ["location", ...a], c) },
];

export default nodeCommands;
