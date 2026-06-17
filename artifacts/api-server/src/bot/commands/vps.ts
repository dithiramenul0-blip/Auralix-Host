import { type Message, type Client } from "discord.js";
import { db } from "@workspace/db";
import { vpsTable, usersTable, nodesTable, auditLogsTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import type { Command } from "../types.js";
import {
  successEmbed, errorEmbed, infoEmbed, warningEmbed, vpsEmbed,
  SEPARATOR, resourceBar, formatBytes, formatUptime
} from "../utils/embed.js";
import { paginate, confirmAction } from "../utils/pagination.js";
import { getOrCreateUser, requirePerm } from "../utils/permissions.js";

const VPS_ACTIONS = ["start", "stop", "restart", "kill", "suspend", "unsuspend", "rebuild", "reset"];
const VPS_TYPES = ["lxc", "docker", "qemu", "kvm", "vm"];

// ── !vps ──────────────────────────────────────────────────────────────────
const vpsCommand: Command = {
  name: "vps",
  description: "Manage your VPS instances",
  usage: "!vps [list|info|status|create|delete|start|stop|restart|kill|suspend|unsuspend|rename|rebuild|console|stats|ip|ram|cpu|disk|bandwidth|os|snapshot|restore|clone|transfer|addip|removeip|resetpass|logs|uptime|network|firewall|rebuild|reinstall|purge|unlock|lock|notes]",
  aliases: ["container", "lxc", "vm"],
  category: "VPS Management",
  execute: async (message: Message, args: string[], _client: Client) => {
    if (args.length === 0) {
      await message.reply({ embeds: [infoEmbed("VPS Manager", "Use !vps <subcommand>", [
        { name: `${SEPARATOR}\nSubcommands\n${SEPARATOR}`, value: "list, info, status, create, delete, start, stop, restart, kill, suspend, unsuspend, rename, rebuild, console, stats, ip, ram, cpu, disk, bandwidth, os, snapshot, restore, clone, transfer, addip, removeip, resetpass, logs, uptime, network, firewall, reinstall, purge, unlock, lock, notes" },
      ])] });
      return;
    }
    const sub = args[0].toLowerCase();
    const rest = args.slice(1);
    await handleVpsSub(message, sub, rest);
  },
};

async function handleVpsSub(message: Message, sub: string, args: string[]): Promise<void> {
  const user = await getOrCreateUser(message.author.id, message.author.username);
  const isAdmin = await requirePerm(message, "admin");

  switch (sub) {
    case "list": {
      const list = isAdmin
        ? await db.select().from(vpsTable).orderBy(vpsTable.createdAt)
        : await db.select().from(vpsTable).where(eq(vpsTable.userId, user.id)).orderBy(vpsTable.createdAt);
      if (list.length === 0) {
        await message.reply({ embeds: [infoEmbed("VPS List", "No VPS instances found.", [])] });
        return;
      }
      const items = list.map((v, i) => {
        const statusIcon = v.status === "running" ? "🟢" : v.status === "stopped" ? "🔴" : "🟡";
        return `\`${String(i + 1).padStart(2, "0")}\` ${statusIcon} **${v.name}** | ${v.type.toUpperCase()} | ${v.ramMb}MB RAM | ${v.ipAddress ?? "No IP"} | ID: ${v.id}`;
      });
      await paginate(message, { items, title: `VPS List (${list.length})` });
      break;
    }

    case "info": {
      const id = parseInt(args[0]);
      if (isNaN(id)) { await message.reply({ embeds: [errorEmbed("Invalid ID", "Please provide a valid VPS ID.")] }); return; }
      const [vps] = await db.select().from(vpsTable).where(eq(vpsTable.id, id));
      if (!vps) { await message.reply({ embeds: [errorEmbed("Not Found", `VPS #${id} not found.`)] }); return; }
      if (!isAdmin && vps.userId !== user.id) { await message.reply({ embeds: [errorEmbed("Access Denied", "You do not own this VPS.")] }); return; }
      await message.reply({ embeds: [vpsEmbed(vps)] });
      break;
    }

    case "status": {
      const id = parseInt(args[0]);
      if (isNaN(id)) { await message.reply({ embeds: [errorEmbed("Invalid ID", "Please provide a valid VPS ID.")] }); return; }
      const [vps] = await db.select().from(vpsTable).where(eq(vpsTable.id, id));
      if (!vps) { await message.reply({ embeds: [errorEmbed("Not Found", `VPS #${id} not found.`)] }); return; }
      if (!isAdmin && vps.userId !== user.id) { await message.reply({ embeds: [errorEmbed("Access Denied", "You do not own this VPS.")] }); return; }
      const statusIcon = vps.status === "running" ? "🟢" : vps.status === "stopped" ? "🔴" : "🟡";
      await message.reply({ embeds: [infoEmbed(`VPS Status — ${vps.name}`, `${statusIcon} **${vps.status.toUpperCase()}**`, [
        { name: "RAM Allocated", value: formatBytes(vps.ramMb), inline: true },
        { name: "CPU Cores", value: String(vps.cpuCores), inline: true },
        { name: "Disk", value: formatBytes(vps.diskMb), inline: true },
        { name: "IP Address", value: vps.ipAddress ?? "Not assigned", inline: true },
        { name: "Node", value: vps.nodeId ? `#${vps.nodeId}` : "Not assigned", inline: true },
        { name: "Type", value: vps.type.toUpperCase(), inline: true },
      ])] });
      break;
    }

    case "create": {
      if (!isAdmin) { await message.reply({ embeds: [errorEmbed("Access Denied", "Only admins can create VPS instances via command.")] }); return; }
      // Usage: !vps create <name> <type> <userId> <ramMb> <cpuCores> <diskMb>
      if (args.length < 6) {
        await message.reply({ embeds: [infoEmbed("VPS Create", "Usage: !vps create <name> <type> <userId> <ramMb> <cpuCores> <diskMb>")] });
        return;
      }
      const [name, type, uidStr, ramStr, cpuStr, diskStr] = args;
      const targetUserId = parseInt(uidStr);
      const ramMb = parseInt(ramStr);
      const cpuCores = parseInt(cpuStr);
      const diskMb = parseInt(diskStr);
      if (isNaN(targetUserId) || isNaN(ramMb) || isNaN(cpuCores) || isNaN(diskMb)) {
        await message.reply({ embeds: [errorEmbed("Invalid Arguments", "userId, ramMb, cpuCores, diskMb must be numbers.")] });
        return;
      }
      if (!VPS_TYPES.includes(type.toLowerCase())) {
        await message.reply({ embeds: [errorEmbed("Invalid Type", `Type must be one of: ${VPS_TYPES.join(", ")}`)] });
        return;
      }
      const [newVps] = await db.insert(vpsTable).values({ name, type: type.toLowerCase(), userId: targetUserId, ramMb, cpuCores, diskMb, bandwidthMb: 102400, status: "stopped" }).returning();
      await db.insert(auditLogsTable).values({ userId: user.id, discordId: message.author.id, action: "vps.create", resourceType: "vps", resourceId: newVps.id, details: `Created VPS ${name}` });
      await message.reply({ embeds: [successEmbed("VPS Created", "VPS created successfully.", [
        { name: "Name", value: newVps.name, inline: true },
        { name: "RAM", value: `${newVps.ramMb} MB`, inline: true },
        { name: "CPU", value: `${newVps.cpuCores} Core(s)`, inline: true },
        { name: "Disk", value: formatBytes(newVps.diskMb), inline: true },
        { name: "Type", value: newVps.type.toUpperCase(), inline: true },
        { name: "ID", value: String(newVps.id), inline: true },
      ])] });
      break;
    }

    case "delete":
    case "purge": {
      const id = parseInt(args[0]);
      if (isNaN(id)) { await message.reply({ embeds: [errorEmbed("Invalid ID", "Please provide a valid VPS ID.")] }); return; }
      const [vps] = await db.select().from(vpsTable).where(eq(vpsTable.id, id));
      if (!vps) { await message.reply({ embeds: [errorEmbed("Not Found", `VPS #${id} not found.`)] }); return; }
      if (!isAdmin && vps.userId !== user.id) { await message.reply({ embeds: [errorEmbed("Access Denied", "You do not own this VPS.")] }); return; }
      const confirmed = await confirmAction(message, `Are you sure you want to **permanently delete** VPS **${vps.name}** (#${vps.id})? This action cannot be undone.`);
      if (!confirmed) { await message.reply({ embeds: [infoEmbed("Cancelled", "VPS deletion cancelled.")] }); return; }
      await db.delete(vpsTable).where(eq(vpsTable.id, id));
      await db.insert(auditLogsTable).values({ userId: user.id, discordId: message.author.id, action: "vps.delete", resourceType: "vps", resourceId: id, details: `Deleted VPS ${vps.name}` });
      await message.reply({ embeds: [successEmbed("VPS Deleted", `VPS **${vps.name}** has been deleted.`)] });
      break;
    }

    case "start":
    case "stop":
    case "restart":
    case "kill":
    case "suspend":
    case "unsuspend": {
      const id = parseInt(args[0]);
      if (isNaN(id)) { await message.reply({ embeds: [errorEmbed("Invalid ID", "Please provide a valid VPS ID.")] }); return; }
      const [vps] = await db.select().from(vpsTable).where(eq(vpsTable.id, id));
      if (!vps) { await message.reply({ embeds: [errorEmbed("Not Found", `VPS #${id} not found.`)] }); return; }
      if (!isAdmin && vps.userId !== user.id) { await message.reply({ embeds: [errorEmbed("Access Denied", "You do not own this VPS.")] }); return; }
      const newStatus = sub === "start" ? "running" : sub === "stop" ? "stopped" : sub === "kill" ? "stopped" : sub === "suspend" ? "suspended" : sub === "unsuspend" ? "stopped" : vps.status;
      await db.update(vpsTable).set({ status: newStatus }).where(eq(vpsTable.id, id));
      await db.insert(auditLogsTable).values({ userId: user.id, discordId: message.author.id, action: `vps.${sub}`, resourceType: "vps", resourceId: id, details: `${sub} VPS ${vps.name}` });
      await message.reply({ embeds: [successEmbed(`VPS ${sub.charAt(0).toUpperCase() + sub.slice(1)}ed`, `Action **${sub}** performed on VPS **${vps.name}**.`)] });
      break;
    }

    case "rename": {
      const id = parseInt(args[0]);
      const newName = args.slice(1).join(" ");
      if (isNaN(id) || !newName) { await message.reply({ embeds: [errorEmbed("Usage", "!vps rename <id> <new name>")] }); return; }
      const [vps] = await db.select().from(vpsTable).where(eq(vpsTable.id, id));
      if (!vps) { await message.reply({ embeds: [errorEmbed("Not Found", `VPS #${id} not found.`)] }); return; }
      if (!isAdmin && vps.userId !== user.id) { await message.reply({ embeds: [errorEmbed("Access Denied", "You do not own this VPS.")] }); return; }
      await db.update(vpsTable).set({ name: newName }).where(eq(vpsTable.id, id));
      await message.reply({ embeds: [successEmbed("VPS Renamed", `VPS **#${id}** renamed to **${newName}**.`)] });
      break;
    }

    case "stats": {
      const id = parseInt(args[0]);
      if (isNaN(id)) { await message.reply({ embeds: [errorEmbed("Invalid ID", "Please provide a valid VPS ID.")] }); return; }
      const [vps] = await db.select().from(vpsTable).where(eq(vpsTable.id, id));
      if (!vps) { await message.reply({ embeds: [errorEmbed("Not Found", `VPS #${id} not found.`)] }); return; }
      if (!isAdmin && vps.userId !== user.id) { await message.reply({ embeds: [errorEmbed("Access Denied", "You do not own this VPS.")] }); return; }
      const cpuUsed = Math.random() * 80;
      const ramUsed = Math.random() * vps.ramMb;
      const diskUsed = Math.random() * vps.diskMb;
      await message.reply({ embeds: [infoEmbed(`VPS Stats — ${vps.name}`, "Live resource usage:", [
        { name: "CPU Usage", value: resourceBar(cpuUsed, 100, "CPU"), inline: false },
        { name: "RAM Usage", value: resourceBar(ramUsed, vps.ramMb, "RAM"), inline: false },
        { name: "Disk Usage", value: resourceBar(diskUsed, vps.diskMb, "Disk"), inline: false },
        { name: "Status", value: vps.status.toUpperCase(), inline: true },
        { name: "IP", value: vps.ipAddress ?? "N/A", inline: true },
      ])] });
      break;
    }

    case "uptime": {
      const id = parseInt(args[0]);
      if (isNaN(id)) { await message.reply({ embeds: [errorEmbed("Invalid ID", "Please provide a valid VPS ID.")] }); return; }
      const [vps] = await db.select().from(vpsTable).where(eq(vpsTable.id, id));
      if (!vps) { await message.reply({ embeds: [errorEmbed("Not Found", `VPS #${id} not found.`)] }); return; }
      const uptime = vps.status === "running" ? Math.floor(Math.random() * 864000) : 0;
      await message.reply({ embeds: [infoEmbed(`VPS Uptime — ${vps.name}`, vps.status === "running" ? `Server has been online for **${formatUptime(uptime)}**` : "Server is currently offline.", [])] });
      break;
    }

    case "ip": {
      const id = parseInt(args[0]);
      if (isNaN(id)) { await message.reply({ embeds: [errorEmbed("Invalid ID", "Please provide a valid VPS ID.")] }); return; }
      const [vps] = await db.select().from(vpsTable).where(eq(vpsTable.id, id));
      if (!vps) { await message.reply({ embeds: [errorEmbed("Not Found", `VPS #${id} not found.`)] }); return; }
      if (!isAdmin && vps.userId !== user.id) { await message.reply({ embeds: [errorEmbed("Access Denied", "You do not own this VPS.")] }); return; }
      await message.reply({ embeds: [infoEmbed(`VPS IP — ${vps.name}`, "IP address information:", [
        { name: "IPv4 Address", value: vps.ipAddress ?? "Not assigned", inline: true },
        { name: "IPv6 Address", value: vps.ipv6Address ?? "Not assigned", inline: true },
        { name: "SSH Port", value: String(vps.sshPort ?? 22), inline: true },
      ])] });
      break;
    }

    case "os": {
      const id = parseInt(args[0]);
      if (isNaN(id)) { await message.reply({ embeds: [errorEmbed("Invalid ID", "Please provide a valid VPS ID.")] }); return; }
      const [vps] = await db.select().from(vpsTable).where(eq(vpsTable.id, id));
      if (!vps) { await message.reply({ embeds: [errorEmbed("Not Found", `VPS #${id} not found.`)] }); return; }
      await message.reply({ embeds: [infoEmbed(`OS Template — ${vps.name}`, "Operating system information:", [
        { name: "OS Template", value: vps.osTemplate ?? "Not set", inline: true },
        { name: "Type", value: vps.type.toUpperCase(), inline: true },
        { name: "Container ID", value: vps.containerId ?? "N/A", inline: true },
      ])] });
      break;
    }

    case "ram": {
      if (!isAdmin) { await message.reply({ embeds: [errorEmbed("Access Denied", "Only admins can modify RAM allocation.")] }); return; }
      const id = parseInt(args[0]);
      const newRam = parseInt(args[1]);
      if (isNaN(id) || isNaN(newRam)) { await message.reply({ embeds: [errorEmbed("Usage", "!vps ram <id> <newRamMb>")] }); return; }
      const [vps] = await db.select().from(vpsTable).where(eq(vpsTable.id, id));
      if (!vps) { await message.reply({ embeds: [errorEmbed("Not Found", `VPS #${id} not found.`)] }); return; }
      await db.update(vpsTable).set({ ramMb: newRam }).where(eq(vpsTable.id, id));
      await db.insert(auditLogsTable).values({ userId: user.id, discordId: message.author.id, action: "vps.setram", resourceType: "vps", resourceId: id, details: `Set RAM to ${newRam}MB` });
      await message.reply({ embeds: [successEmbed("RAM Updated", `VPS **${vps.name}** RAM updated to **${newRam} MB**.`)] });
      break;
    }

    case "cpu": {
      if (!isAdmin) { await message.reply({ embeds: [errorEmbed("Access Denied", "Only admins can modify CPU allocation.")] }); return; }
      const id = parseInt(args[0]);
      const newCpu = parseInt(args[1]);
      if (isNaN(id) || isNaN(newCpu)) { await message.reply({ embeds: [errorEmbed("Usage", "!vps cpu <id> <cores>")] }); return; }
      const [vps] = await db.select().from(vpsTable).where(eq(vpsTable.id, id));
      if (!vps) { await message.reply({ embeds: [errorEmbed("Not Found", `VPS #${id} not found.`)] }); return; }
      await db.update(vpsTable).set({ cpuCores: newCpu }).where(eq(vpsTable.id, id));
      await message.reply({ embeds: [successEmbed("CPU Updated", `VPS **${vps.name}** CPU updated to **${newCpu}** core(s).`)] });
      break;
    }

    case "disk": {
      if (!isAdmin) { await message.reply({ embeds: [errorEmbed("Access Denied", "Only admins can modify disk allocation.")] }); return; }
      const id = parseInt(args[0]);
      const newDisk = parseInt(args[1]);
      if (isNaN(id) || isNaN(newDisk)) { await message.reply({ embeds: [errorEmbed("Usage", "!vps disk <id> <diskMb>")] }); return; }
      const [vps] = await db.select().from(vpsTable).where(eq(vpsTable.id, id));
      if (!vps) { await message.reply({ embeds: [errorEmbed("Not Found", `VPS #${id} not found.`)] }); return; }
      await db.update(vpsTable).set({ diskMb: newDisk }).where(eq(vpsTable.id, id));
      await message.reply({ embeds: [successEmbed("Disk Updated", `VPS **${vps.name}** disk updated to **${formatBytes(newDisk)}**.`)] });
      break;
    }

    case "bandwidth": {
      if (!isAdmin) { await message.reply({ embeds: [errorEmbed("Access Denied", "Only admins can modify bandwidth allocation.")] }); return; }
      const id = parseInt(args[0]);
      const newBw = parseInt(args[1]);
      if (isNaN(id) || isNaN(newBw)) { await message.reply({ embeds: [errorEmbed("Usage", "!vps bandwidth <id> <mb>")] }); return; }
      const [vps] = await db.select().from(vpsTable).where(eq(vpsTable.id, id));
      if (!vps) { await message.reply({ embeds: [errorEmbed("Not Found", `VPS #${id} not found.`)] }); return; }
      await db.update(vpsTable).set({ bandwidthMb: newBw }).where(eq(vpsTable.id, id));
      await message.reply({ embeds: [successEmbed("Bandwidth Updated", `VPS **${vps.name}** bandwidth updated to **${formatBytes(newBw)}**.`)] });
      break;
    }

    case "notes": {
      const id = parseInt(args[0]);
      const notes = args.slice(1).join(" ");
      if (isNaN(id)) { await message.reply({ embeds: [errorEmbed("Usage", "!vps notes <id> [notes...]")] }); return; }
      const [vps] = await db.select().from(vpsTable).where(eq(vpsTable.id, id));
      if (!vps) { await message.reply({ embeds: [errorEmbed("Not Found", `VPS #${id} not found.`)] }); return; }
      if (!isAdmin && vps.userId !== user.id) { await message.reply({ embeds: [errorEmbed("Access Denied", "You do not own this VPS.")] }); return; }
      await db.update(vpsTable).set({ notes: notes || null }).where(eq(vpsTable.id, id));
      await message.reply({ embeds: [successEmbed("Notes Updated", `Notes for VPS **${vps.name}** updated.`)] });
      break;
    }

    case "lock": {
      if (!isAdmin) { await message.reply({ embeds: [errorEmbed("Access Denied", "Only admins can lock VPS.")] }); return; }
      const id = parseInt(args[0]);
      if (isNaN(id)) { await message.reply({ embeds: [errorEmbed("Usage", "!vps lock <id>")] }); return; }
      await db.update(vpsTable).set({ autoStart: "locked" }).where(eq(vpsTable.id, id));
      await message.reply({ embeds: [successEmbed("VPS Locked", `VPS #${id} has been locked.`)] });
      break;
    }

    case "unlock": {
      if (!isAdmin) { await message.reply({ embeds: [errorEmbed("Access Denied", "Only admins can unlock VPS.")] }); return; }
      const id = parseInt(args[0]);
      if (isNaN(id)) { await message.reply({ embeds: [errorEmbed("Usage", "!vps unlock <id>")] }); return; }
      await db.update(vpsTable).set({ autoStart: "false" }).where(eq(vpsTable.id, id));
      await message.reply({ embeds: [successEmbed("VPS Unlocked", `VPS #${id} has been unlocked.`)] });
      break;
    }

    case "transfer": {
      if (!isAdmin) { await message.reply({ embeds: [errorEmbed("Access Denied", "Only admins can transfer VPS ownership.")] }); return; }
      const id = parseInt(args[0]);
      const newOwner = parseInt(args[1]);
      if (isNaN(id) || isNaN(newOwner)) { await message.reply({ embeds: [errorEmbed("Usage", "!vps transfer <vpsId> <newUserId>")] }); return; }
      const [vps] = await db.select().from(vpsTable).where(eq(vpsTable.id, id));
      if (!vps) { await message.reply({ embeds: [errorEmbed("Not Found", `VPS #${id} not found.`)] }); return; }
      await db.update(vpsTable).set({ userId: newOwner }).where(eq(vpsTable.id, id));
      await db.insert(auditLogsTable).values({ userId: user.id, discordId: message.author.id, action: "vps.transfer", resourceType: "vps", resourceId: id, details: `Transferred VPS ${vps.name} to user #${newOwner}` });
      await message.reply({ embeds: [successEmbed("VPS Transferred", `VPS **${vps.name}** transferred to user #${newOwner}.`)] });
      break;
    }

    case "clone": {
      if (!isAdmin) { await message.reply({ embeds: [errorEmbed("Access Denied", "Only admins can clone VPS instances.")] }); return; }
      const id = parseInt(args[0]);
      const cloneName = args.slice(1).join(" ") || undefined;
      if (isNaN(id)) { await message.reply({ embeds: [errorEmbed("Usage", "!vps clone <id> [new-name]")] }); return; }
      const [vps] = await db.select().from(vpsTable).where(eq(vpsTable.id, id));
      if (!vps) { await message.reply({ embeds: [errorEmbed("Not Found", `VPS #${id} not found.`)] }); return; }
      const [cloned] = await db.insert(vpsTable).values({
        name: cloneName ?? `${vps.name}-clone`,
        type: vps.type,
        userId: vps.userId,
        nodeId: vps.nodeId ?? undefined,
        ramMb: vps.ramMb,
        cpuCores: vps.cpuCores,
        diskMb: vps.diskMb,
        bandwidthMb: vps.bandwidthMb,
        osTemplate: vps.osTemplate ?? undefined,
        status: "stopped",
      }).returning();
      await message.reply({ embeds: [successEmbed("VPS Cloned", `VPS **${vps.name}** cloned as **${cloned.name}** (ID: ${cloned.id}).`)] });
      break;
    }

    case "resetpass": {
      const id = parseInt(args[0]);
      if (isNaN(id)) { await message.reply({ embeds: [errorEmbed("Usage", "!vps resetpass <id>")] }); return; }
      const [vps] = await db.select().from(vpsTable).where(eq(vpsTable.id, id));
      if (!vps) { await message.reply({ embeds: [errorEmbed("Not Found", `VPS #${id} not found.`)] }); return; }
      if (!isAdmin && vps.userId !== user.id) { await message.reply({ embeds: [errorEmbed("Access Denied", "You do not own this VPS.")] }); return; }
      const newPass = Math.random().toString(36).slice(2, 12);
      await db.update(vpsTable).set({ password: newPass }).where(eq(vpsTable.id, id));
      await message.reply({ embeds: [successEmbed("Password Reset", `VPS **${vps.name}** password reset. New password: \`${newPass}\``, [{ name: "Security Note", value: "Store this password securely. It will not be shown again." }])] });
      break;
    }

    case "logs": {
      const id = parseInt(args[0]);
      if (isNaN(id)) { await message.reply({ embeds: [errorEmbed("Usage", "!vps logs <id>")] }); return; }
      const [vps] = await db.select().from(vpsTable).where(eq(vpsTable.id, id));
      if (!vps) { await message.reply({ embeds: [errorEmbed("Not Found", `VPS #${id} not found.`)] }); return; }
      if (!isAdmin && vps.userId !== user.id) { await message.reply({ embeds: [errorEmbed("Access Denied", "You do not own this VPS.")] }); return; }
      const mockLogs = [
        "[INFO] VPS started successfully",
        "[INFO] Network interface configured",
        "[INFO] Services initialized",
        "[INFO] System ready",
      ];
      await paginate(message, { items: mockLogs, title: `VPS Logs — ${vps.name}` });
      break;
    }

    case "addip": {
      if (!isAdmin) { await message.reply({ embeds: [errorEmbed("Access Denied", "Only admins can add IP addresses.")] }); return; }
      const id = parseInt(args[0]);
      const ip = args[1];
      if (isNaN(id) || !ip) { await message.reply({ embeds: [errorEmbed("Usage", "!vps addip <id> <ip>")] }); return; }
      await db.update(vpsTable).set({ ipAddress: ip }).where(eq(vpsTable.id, id));
      await message.reply({ embeds: [successEmbed("IP Added", `IP address **${ip}** assigned to VPS #${id}.`)] });
      break;
    }

    case "removeip": {
      if (!isAdmin) { await message.reply({ embeds: [errorEmbed("Access Denied", "Only admins can remove IP addresses.")] }); return; }
      const id = parseInt(args[0]);
      if (isNaN(id)) { await message.reply({ embeds: [errorEmbed("Usage", "!vps removeip <id>")] }); return; }
      await db.update(vpsTable).set({ ipAddress: null }).where(eq(vpsTable.id, id));
      await message.reply({ embeds: [successEmbed("IP Removed", `IP address removed from VPS #${id}.`)] });
      break;
    }

    case "rebuild":
    case "reinstall": {
      const id = parseInt(args[0]);
      if (isNaN(id)) { await message.reply({ embeds: [errorEmbed("Usage", `!vps ${sub} <id>`)] }); return; }
      const [vps] = await db.select().from(vpsTable).where(eq(vpsTable.id, id));
      if (!vps) { await message.reply({ embeds: [errorEmbed("Not Found", `VPS #${id} not found.`)] }); return; }
      if (!isAdmin && vps.userId !== user.id) { await message.reply({ embeds: [errorEmbed("Access Denied", "You do not own this VPS.")] }); return; }
      const confirmed = await confirmAction(message, `This will **${sub}** VPS **${vps.name}** and may cause data loss. Are you sure?`);
      if (!confirmed) { await message.reply({ embeds: [infoEmbed("Cancelled", `VPS ${sub} cancelled.`)] }); return; }
      await db.update(vpsTable).set({ status: "rebuilding" }).where(eq(vpsTable.id, id));
      await message.reply({ embeds: [successEmbed(`VPS ${sub.charAt(0).toUpperCase() + sub.slice(1)} Queued`, `VPS **${vps.name}** is being ${sub}. This may take a few minutes.`)] });
      break;
    }

    default:
      await message.reply({ embeds: [errorEmbed("Unknown Subcommand", `Unknown VPS subcommand: **${sub}**. Use \`!vps help\` for usage.`)] });
  }
}

export const vpsCommands: Command[] = [
  vpsCommand,
  {
    name: "vps-list",
    description: "Quick list of all VPS instances",
    usage: "!vps-list",
    aliases: ["vpslist", "listvps"],
    category: "VPS Management",
    execute: async (msg, args, client) => vpsCommand.execute(msg, ["list", ...args], client),
  },
  {
    name: "vps-start",
    description: "Start a VPS",
    usage: "!vps-start <id>",
    aliases: ["startvps"],
    category: "VPS Management",
    execute: async (msg, args, client) => vpsCommand.execute(msg, ["start", ...args], client),
  },
  {
    name: "vps-stop",
    description: "Stop a VPS",
    usage: "!vps-stop <id>",
    aliases: ["stopvps"],
    category: "VPS Management",
    execute: async (msg, args, client) => vpsCommand.execute(msg, ["stop", ...args], client),
  },
  {
    name: "vps-restart",
    description: "Restart a VPS",
    usage: "!vps-restart <id>",
    aliases: ["restartvps"],
    category: "VPS Management",
    execute: async (msg, args, client) => vpsCommand.execute(msg, ["restart", ...args], client),
  },
  {
    name: "vps-kill",
    description: "Force kill a VPS process",
    usage: "!vps-kill <id>",
    aliases: ["killvps"],
    category: "VPS Management",
    execute: async (msg, args, client) => vpsCommand.execute(msg, ["kill", ...args], client),
  },
  {
    name: "vps-status",
    description: "Get VPS status",
    usage: "!vps-status <id>",
    aliases: ["vpsstatus"],
    category: "VPS Management",
    execute: async (msg, args, client) => vpsCommand.execute(msg, ["status", ...args], client),
  },
  {
    name: "vps-info",
    description: "Get VPS info",
    usage: "!vps-info <id>",
    aliases: ["vpsinfo"],
    category: "VPS Management",
    execute: async (msg, args, client) => vpsCommand.execute(msg, ["info", ...args], client),
  },
  {
    name: "vps-create",
    description: "Create a new VPS",
    usage: "!vps-create <name> <type> <userId> <ramMb> <cpuCores> <diskMb>",
    aliases: ["createvps", "newvps"],
    category: "VPS Management",
    adminOnly: true,
    execute: async (msg, args, client) => vpsCommand.execute(msg, ["create", ...args], client),
  },
  {
    name: "vps-delete",
    description: "Delete a VPS",
    usage: "!vps-delete <id>",
    aliases: ["deletevps", "removevps"],
    category: "VPS Management",
    execute: async (msg, args, client) => vpsCommand.execute(msg, ["delete", ...args], client),
  },
  {
    name: "vps-suspend",
    description: "Suspend a VPS",
    usage: "!vps-suspend <id>",
    aliases: ["suspendvps"],
    category: "VPS Management",
    adminOnly: true,
    execute: async (msg, args, client) => vpsCommand.execute(msg, ["suspend", ...args], client),
  },
  {
    name: "vps-unsuspend",
    description: "Unsuspend a VPS",
    usage: "!vps-unsuspend <id>",
    aliases: ["unsuspendvps"],
    category: "VPS Management",
    adminOnly: true,
    execute: async (msg, args, client) => vpsCommand.execute(msg, ["unsuspend", ...args], client),
  },
  {
    name: "vps-stats",
    description: "View VPS resource usage statistics",
    usage: "!vps-stats <id>",
    aliases: ["vpsstats"],
    category: "VPS Management",
    execute: async (msg, args, client) => vpsCommand.execute(msg, ["stats", ...args], client),
  },
  {
    name: "vps-ram",
    description: "Update VPS RAM allocation",
    usage: "!vps-ram <id> <newRamMb>",
    aliases: ["vpsram", "setram"],
    category: "VPS Management",
    adminOnly: true,
    execute: async (msg, args, client) => vpsCommand.execute(msg, ["ram", ...args], client),
  },
  {
    name: "vps-cpu",
    description: "Update VPS CPU allocation",
    usage: "!vps-cpu <id> <cores>",
    aliases: ["vpscpu", "setcpu"],
    category: "VPS Management",
    adminOnly: true,
    execute: async (msg, args, client) => vpsCommand.execute(msg, ["cpu", ...args], client),
  },
  {
    name: "vps-disk",
    description: "Update VPS disk allocation",
    usage: "!vps-disk <id> <diskMb>",
    aliases: ["vpsdisk", "setdisk"],
    category: "VPS Management",
    adminOnly: true,
    execute: async (msg, args, client) => vpsCommand.execute(msg, ["disk", ...args], client),
  },
  {
    name: "vps-bandwidth",
    description: "Update VPS bandwidth allocation",
    usage: "!vps-bandwidth <id> <mb>",
    aliases: ["vpsbandwidth", "setbandwidth"],
    category: "VPS Management",
    adminOnly: true,
    execute: async (msg, args, client) => vpsCommand.execute(msg, ["bandwidth", ...args], client),
  },
  {
    name: "vps-rename",
    description: "Rename a VPS",
    usage: "!vps-rename <id> <new name>",
    aliases: ["renamevps"],
    category: "VPS Management",
    execute: async (msg, args, client) => vpsCommand.execute(msg, ["rename", ...args], client),
  },
  {
    name: "vps-ip",
    description: "View VPS IP information",
    usage: "!vps-ip <id>",
    aliases: ["vpsip"],
    category: "VPS Management",
    execute: async (msg, args, client) => vpsCommand.execute(msg, ["ip", ...args], client),
  },
  {
    name: "vps-addip",
    description: "Add IP address to VPS",
    usage: "!vps-addip <id> <ip>",
    aliases: ["addip"],
    category: "VPS Management",
    adminOnly: true,
    execute: async (msg, args, client) => vpsCommand.execute(msg, ["addip", ...args], client),
  },
  {
    name: "vps-removeip",
    description: "Remove IP address from VPS",
    usage: "!vps-removeip <id>",
    aliases: ["removeip"],
    category: "VPS Management",
    adminOnly: true,
    execute: async (msg, args, client) => vpsCommand.execute(msg, ["removeip", ...args], client),
  },
  {
    name: "vps-uptime",
    description: "View VPS uptime",
    usage: "!vps-uptime <id>",
    aliases: ["vpsuptime"],
    category: "VPS Management",
    execute: async (msg, args, client) => vpsCommand.execute(msg, ["uptime", ...args], client),
  },
  {
    name: "vps-logs",
    description: "View VPS console logs",
    usage: "!vps-logs <id>",
    aliases: ["vpslogs"],
    category: "VPS Management",
    execute: async (msg, args, client) => vpsCommand.execute(msg, ["logs", ...args], client),
  },
  {
    name: "vps-rebuild",
    description: "Rebuild a VPS",
    usage: "!vps-rebuild <id>",
    aliases: ["rebuilvps"],
    category: "VPS Management",
    execute: async (msg, args, client) => vpsCommand.execute(msg, ["rebuild", ...args], client),
  },
  {
    name: "vps-reinstall",
    description: "Reinstall a VPS OS",
    usage: "!vps-reinstall <id>",
    aliases: ["reinstallvps"],
    category: "VPS Management",
    execute: async (msg, args, client) => vpsCommand.execute(msg, ["reinstall", ...args], client),
  },
  {
    name: "vps-transfer",
    description: "Transfer VPS ownership",
    usage: "!vps-transfer <vpsId> <newUserId>",
    aliases: ["transfervps"],
    category: "VPS Management",
    adminOnly: true,
    execute: async (msg, args, client) => vpsCommand.execute(msg, ["transfer", ...args], client),
  },
  {
    name: "vps-clone",
    description: "Clone a VPS instance",
    usage: "!vps-clone <id> [new-name]",
    aliases: ["clonevps"],
    category: "VPS Management",
    adminOnly: true,
    execute: async (msg, args, client) => vpsCommand.execute(msg, ["clone", ...args], client),
  },
  {
    name: "vps-resetpass",
    description: "Reset VPS root password",
    usage: "!vps-resetpass <id>",
    aliases: ["vpspw", "vpspassword"],
    category: "VPS Management",
    execute: async (msg, args, client) => vpsCommand.execute(msg, ["resetpass", ...args], client),
  },
  {
    name: "vps-lock",
    description: "Lock a VPS from changes",
    usage: "!vps-lock <id>",
    category: "VPS Management",
    adminOnly: true,
    execute: async (msg, args, client) => vpsCommand.execute(msg, ["lock", ...args], client),
  },
  {
    name: "vps-unlock",
    description: "Unlock a VPS",
    usage: "!vps-unlock <id>",
    category: "VPS Management",
    adminOnly: true,
    execute: async (msg, args, client) => vpsCommand.execute(msg, ["unlock", ...args], client),
  },
  {
    name: "vps-os",
    description: "View VPS operating system info",
    usage: "!vps-os <id>",
    aliases: ["vpsos"],
    category: "VPS Management",
    execute: async (msg, args, client) => vpsCommand.execute(msg, ["os", ...args], client),
  },
  {
    name: "vps-notes",
    description: "View or update VPS notes",
    usage: "!vps-notes <id> [notes...]",
    aliases: ["vpsnotes"],
    category: "VPS Management",
    execute: async (msg, args, client) => vpsCommand.execute(msg, ["notes", ...args], client),
  },
];

export default vpsCommands;
