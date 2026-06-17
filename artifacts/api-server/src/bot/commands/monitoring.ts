import { type Message, type Client } from "discord.js";
import { db } from "@workspace/db";
import { alertsTable, monitoringMetricsTable, serversTable, vpsTable, nodesTable, auditLogsTable } from "@workspace/db";
import { eq, and, desc, count } from "drizzle-orm";
import type { Command } from "../types.js";
import { successEmbed, errorEmbed, infoEmbed, warningEmbed, SEPARATOR, resourceBar } from "../utils/embed.js";
import { paginate } from "../utils/pagination.js";
import { getOrCreateUser, requirePerm } from "../utils/permissions.js";

const monitorCommand: Command = {
  name: "monitor",
  description: "Monitoring and alert management",
  usage: "!monitor [status|nodes|servers|vps|alerts|clear-alert|resolve|unresolve|metrics|health|uptime|cpu|ram|disk|network|summary|history]",
  aliases: ["monitoring", "mon"],
  category: "Monitoring",
  execute: async (message: Message, args: string[], _client: Client) => {
    if (args.length === 0) args = ["summary"];
    const sub = args[0].toLowerCase();
    const rest = args.slice(1);
    const user = await getOrCreateUser(message.author.id, message.author.username);
    const isAdmin = await requirePerm(message, "admin");
    const isStaff = await requirePerm(message, "staff");
    await handleMonitorSub(message, sub, rest, user, isAdmin, isStaff);
  },
};

async function handleMonitorSub(message: Message, sub: string, args: string[], user: { id: number }, isAdmin: boolean, isStaff: boolean): Promise<void> {
  switch (sub) {
    case "summary":
    case "status": {
      const nodes = await db.select().from(nodesTable);
      const servers = await db.select().from(serversTable);
      const vps = await db.select().from(vpsTable);
      const [alertCount] = await db.select({ count: count() }).from(alertsTable).where(eq(alertsTable.isResolved, false));
      const onlineNodes = nodes.filter(n => n.status === "online").length;
      const runningServers = servers.filter(s => s.status === "running").length;
      const runningVps = vps.filter(v => v.status === "running").length;
      await message.reply({ embeds: [infoEmbed("Platform Health Monitor", "Real-time monitoring overview:", [
        { name: "Nodes", value: `🟢 ${onlineNodes}/${nodes.length} Online`, inline: true },
        { name: "Servers", value: `🟢 ${runningServers}/${servers.length} Running`, inline: true },
        { name: "VPS", value: `🟢 ${runningVps}/${vps.length} Running`, inline: true },
        { name: "Active Alerts", value: String(alertCount?.count ?? 0), inline: true },
        { name: "Total RAM Used", value: `${nodes.reduce((a, n) => a + n.usedRamMb, 0)} MB / ${nodes.reduce((a, n) => a + n.totalRamMb, 0)} MB`, inline: true },
        { name: "Total Disk Used", value: `${nodes.reduce((a, n) => a + n.usedDiskMb, 0)} MB / ${nodes.reduce((a, n) => a + n.totalDiskMb, 0)} MB`, inline: true },
      ])] });
      break;
    }

    case "alerts": {
      const showResolved = args[0] === "all";
      const query = showResolved
        ? await db.select().from(alertsTable).orderBy(desc(alertsTable.createdAt))
        : await db.select().from(alertsTable).where(eq(alertsTable.isResolved, false)).orderBy(desc(alertsTable.createdAt));
      if (query.length === 0) { await message.reply({ embeds: [infoEmbed("No Alerts", "No active alerts. All systems operational.")] }); return; }
      const items = query.map((a, i) => {
        const sevIcon = a.severity === "critical" ? "🔴" : a.severity === "high" ? "🟠" : a.severity === "warning" ? "🟡" : "🔵";
        const statusIcon = a.isResolved ? "✅" : "⚠️";
        return `\`${String(i + 1).padStart(2, "0")}\` ${statusIcon}${sevIcon} **${a.title}** | ${a.resourceType} | ${a.severity.toUpperCase()} | ID: ${a.id}`;
      });
      await paginate(message, { items, title: `Alerts — ${showResolved ? "All" : "Active"} (${query.length})` });
      break;
    }

    case "resolve": {
      if (!isAdmin && !isStaff) { await message.reply({ embeds: [errorEmbed("Access Denied", "Staff permissions required.")] }); return; }
      const id = parseInt(args[0]);
      if (isNaN(id)) { await message.reply({ embeds: [errorEmbed("Usage", "!monitor resolve <alertId>")] }); return; }
      const [alert] = await db.select().from(alertsTable).where(eq(alertsTable.id, id));
      if (!alert) { await message.reply({ embeds: [errorEmbed("Not Found", `Alert #${id} not found.`)] }); return; }
      await db.update(alertsTable).set({ isResolved: true, resolvedAt: new Date(), resolvedById: message.author.id }).where(eq(alertsTable.id, id));
      await message.reply({ embeds: [successEmbed("Alert Resolved", `Alert **${alert.title}** (#${id}) has been resolved.`)] });
      break;
    }

    case "unresolve": {
      if (!isAdmin && !isStaff) { await message.reply({ embeds: [errorEmbed("Access Denied", "Staff permissions required.")] }); return; }
      const id = parseInt(args[0]);
      if (isNaN(id)) { await message.reply({ embeds: [errorEmbed("Usage", "!monitor unresolve <alertId>")] }); return; }
      await db.update(alertsTable).set({ isResolved: false, resolvedAt: null, resolvedById: null }).where(eq(alertsTable.id, id));
      await message.reply({ embeds: [successEmbed("Alert Reopened", `Alert #${id} has been marked as unresolved.`)] });
      break;
    }

    case "nodes": {
      const nodes = await db.select().from(nodesTable);
      const items = nodes.map((n, i) => {
        const icon = n.status === "online" ? "🟢" : "🔴";
        const ramPct = Math.round((n.usedRamMb / Math.max(n.totalRamMb, 1)) * 100);
        const diskPct = Math.round((n.usedDiskMb / Math.max(n.totalDiskMb, 1)) * 100);
        return `\`${i + 1}\` ${icon} **${n.name}** | RAM: ${ramPct}% | Disk: ${diskPct}% | Servers: ${n.serverCount}/${n.maxServers} | ${n.location ?? "N/A"}`;
      });
      await paginate(message, { items, title: `Node Health (${nodes.length})` });
      break;
    }

    case "servers": {
      const servers = await db.select().from(serversTable).orderBy(desc(serversTable.updatedAt));
      const items = servers.map((s, i) => {
        const icon = s.status === "running" ? "🟢" : s.status === "stopped" ? "🔴" : "🟡";
        return `\`${i + 1}\` ${icon} **${s.name}** | Node #${s.nodeId ?? "N/A"} | ${s.ramMb}MB RAM | ${s.cpuPercent}% CPU | ID: ${s.id}`;
      });
      await paginate(message, { items, title: `Server Monitor (${servers.length})` });
      break;
    }

    case "vps": {
      const vpsList = await db.select().from(vpsTable).orderBy(desc(vpsTable.updatedAt));
      const items = vpsList.map((v, i) => {
        const icon = v.status === "running" ? "🟢" : v.status === "stopped" ? "🔴" : "🟡";
        return `\`${i + 1}\` ${icon} **${v.name}** | ${v.type.toUpperCase()} | Node #${v.nodeId ?? "N/A"} | ${v.ramMb}MB RAM | ${v.ipAddress ?? "No IP"}`;
      });
      await paginate(message, { items, title: `VPS Monitor (${vpsList.length})` });
      break;
    }

    case "create-alert": {
      if (!isAdmin && !isStaff) { await message.reply({ embeds: [errorEmbed("Access Denied", "Staff permissions required.")] }); return; }
      const severity = args[0]?.toLowerCase() ?? "warning";
      const resourceType = args[1] ?? "system";
      const title = args.slice(2).join(" ") || "Manual alert";
      if (!["info", "warning", "high", "critical"].includes(severity)) {
        await message.reply({ embeds: [errorEmbed("Invalid Severity", "Severity: info, warning, high, critical")] });
        return;
      }
      const [alert] = await db.insert(alertsTable).values({ title, message: `Manual alert created by ${message.author.username}`, severity, resourceType, isResolved: false }).returning();
      await message.reply({ embeds: [warningEmbed("Alert Created", `Alert **${title}** created.`, `Severity: ${severity.toUpperCase()} | ID: ${alert.id}`)] });
      break;
    }

    case "health": {
      const nodes = await db.select().from(nodesTable);
      const servers = await db.select().from(serversTable);
      const [unresolved] = await db.select({ count: count() }).from(alertsTable).where(eq(alertsTable.isResolved, false));
      const healthScore = Math.max(0, 100 - (unresolved?.count ?? 0) * 5);
      await message.reply({ embeds: [infoEmbed("Platform Health", `Overall health score: **${healthScore}/100**`, [
        { name: "Health Bar", value: resourceBar(healthScore, 100, "Health"), inline: false },
        { name: "Nodes Online", value: `${nodes.filter(n => n.status === "online").length}/${nodes.length}`, inline: true },
        { name: "Servers Running", value: `${servers.filter(s => s.status === "running").length}/${servers.length}`, inline: true },
        { name: "Active Alerts", value: String(unresolved?.count ?? 0), inline: true },
      ])] });
      break;
    }

    default:
      await message.reply({ embeds: [errorEmbed("Unknown Subcommand", `Unknown: **${sub}**`)] });
  }
}

const alertCommand: Command = {
  name: "alert",
  description: "Alert management",
  usage: "!alert [list|create|resolve|unresolve|delete|info]",
  aliases: ["alerts"],
  category: "Monitoring",
  execute: async (message: Message, args: string[], client: Client) => {
    return monitorCommand.execute(message, args.length ? args : ["alerts"], client);
  },
};

export const monitoringCommands: Command[] = [
  monitorCommand,
  alertCommand,
  { name: "status", description: "Platform health overview", usage: "!status", aliases: ["health", "uptime"], category: "Monitoring", execute: async (m, a, c) => monitorCommand.execute(m, ["status"], c) },
  { name: "alerts", description: "View active alerts", usage: "!alerts", category: "Monitoring", execute: async (m, a, c) => monitorCommand.execute(m, ["alerts", ...a], c) },
  { name: "resolve-alert", description: "Resolve an alert", usage: "!resolve-alert <id>", aliases: ["resolvealert"], category: "Monitoring", staffOnly: true, execute: async (m, a, c) => monitorCommand.execute(m, ["resolve", ...a], c) },
  { name: "node-health", description: "Node health overview", usage: "!node-health", aliases: ["nodehealth"], category: "Monitoring", execute: async (m, a, c) => monitorCommand.execute(m, ["nodes"], c) },
  { name: "server-health", description: "Server health overview", usage: "!server-health", aliases: ["serverhealth"], category: "Monitoring", execute: async (m, a, c) => monitorCommand.execute(m, ["servers"], c) },
  { name: "vps-health", description: "VPS health overview", usage: "!vps-health", aliases: ["vpshealth"], category: "Monitoring", execute: async (m, a, c) => monitorCommand.execute(m, ["vps"], c) },
  { name: "platform-health", description: "Full platform health report", usage: "!platform-health", aliases: ["platformhealth"], category: "Monitoring", execute: async (m, a, c) => monitorCommand.execute(m, ["health"], c) },
  { name: "create-alert", description: "Manually create an alert", usage: "!create-alert <severity> <type> <title>", aliases: ["newalert"], category: "Monitoring", staffOnly: true, execute: async (m, a, c) => monitorCommand.execute(m, ["create-alert", ...a], c) },
];

export default monitoringCommands;
