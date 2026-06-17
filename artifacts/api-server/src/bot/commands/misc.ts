import { type Message, type Client } from "discord.js";
import { db } from "@workspace/db";
import { firewallRulesTable, networksTable, eggsTable, nestsTable, allocationsTable, serverDatabasesTable, auditLogsTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import type { Command } from "../types.js";
import { successEmbed, errorEmbed, infoEmbed, warningEmbed, SEPARATOR, formatBytes } from "../utils/embed.js";
import { paginate, confirmAction } from "../utils/pagination.js";
import { getOrCreateUser, requirePerm } from "../utils/permissions.js";

// ── FIREWALL COMMANDS ──────────────────────────────────────────────────────
export const firewallCommands: Command[] = [
  {
    name: "firewall",
    description: "Firewall rule management",
    usage: "!firewall [list|add|remove|enable|disable|info|status]",
    aliases: ["fw", "iptables"],
    category: "Firewall Management",
    adminOnly: true,
    execute: async (message: Message, args: string[], _client: Client) => {
      const user = await getOrCreateUser(message.author.id, message.author.username);
      if (!await requirePerm(message, "admin")) { await message.reply({ embeds: [errorEmbed("Access Denied", "Admin required.")] }); return; }
      if (args.length === 0) { await message.reply({ embeds: [infoEmbed("Firewall Manager", "!firewall [list|add|remove|enable|disable|info]")] }); return; }
      const sub = args[0].toLowerCase();
      switch (sub) {
        case "list": {
          const rules = await db.select().from(firewallRulesTable).orderBy(firewallRulesTable.priority);
          if (rules.length === 0) { await message.reply({ embeds: [infoEmbed("No Rules", "No firewall rules configured.")] }); return; }
          const items = rules.map((r, i) => {
            const icon = r.isActive ? "🟢" : "🔴";
            return `\`${String(i + 1).padStart(2, "0")}\` ${icon} **${r.name}** | ${r.direction.toUpperCase()} ${r.protocol.toUpperCase()}:${r.port ?? "*"} | ${r.action.toUpperCase()} | Priority: ${r.priority}`;
          });
          await paginate(message, { items, title: `Firewall Rules (${rules.length})` });
          break;
        }
        case "add": {
          const [name, direction, protocol, port, action] = args.slice(1);
          if (!name || !direction || !protocol) { await message.reply({ embeds: [errorEmbed("Usage", "!firewall add <name> <in|out> <tcp|udp|icmp> [port] [allow|deny]")] }); return; }
          const [rule] = await db.insert(firewallRulesTable).values({ name, direction, protocol, port: port ?? undefined, action: action ?? "allow", priority: 100 }).returning();
          await message.reply({ embeds: [successEmbed("Rule Added", `Firewall rule **${rule.name}** added.`, [{ name: "Direction", value: rule.direction, inline: true }, { name: "Protocol", value: rule.protocol, inline: true }, { name: "Port", value: rule.port ?? "*", inline: true }, { name: "Action", value: rule.action.toUpperCase(), inline: true }])] });
          break;
        }
        case "remove":
        case "delete": {
          const id = parseInt(args[1]);
          if (isNaN(id)) { await message.reply({ embeds: [errorEmbed("Usage", "!firewall remove <id>")] }); return; }
          const [rule] = await db.select().from(firewallRulesTable).where(eq(firewallRulesTable.id, id));
          if (!rule) { await message.reply({ embeds: [errorEmbed("Not Found", `Rule #${id} not found.`)] }); return; }
          await db.delete(firewallRulesTable).where(eq(firewallRulesTable.id, id));
          await message.reply({ embeds: [successEmbed("Rule Removed", `Firewall rule **${rule.name}** removed.`)] });
          break;
        }
        case "enable": {
          const id = parseInt(args[1]);
          if (isNaN(id)) { await message.reply({ embeds: [errorEmbed("Usage", "!firewall enable <id>")] }); return; }
          await db.update(firewallRulesTable).set({ isActive: true }).where(eq(firewallRulesTable.id, id));
          await message.reply({ embeds: [successEmbed("Rule Enabled", `Firewall rule #${id} enabled.`)] });
          break;
        }
        case "disable": {
          const id = parseInt(args[1]);
          if (isNaN(id)) { await message.reply({ embeds: [errorEmbed("Usage", "!firewall disable <id>")] }); return; }
          await db.update(firewallRulesTable).set({ isActive: false }).where(eq(firewallRulesTable.id, id));
          await message.reply({ embeds: [warningEmbed("Rule Disabled", `Firewall rule #${id} disabled.`)] });
          break;
        }
        default:
          await message.reply({ embeds: [errorEmbed("Unknown", `Unknown subcommand: ${sub}`)] });
      }
    },
  },
  { name: "fw-list", description: "List firewall rules", usage: "!fw-list", aliases: ["fwlist"], category: "Firewall Management", adminOnly: true, execute: async (m, a, c) => { const fw = firewallCommands[0]; await fw.execute(m, ["list"], c); } },
  { name: "fw-add", description: "Add firewall rule", usage: "!fw-add <name> <direction> <protocol> [port] [action]", aliases: ["addrule"], category: "Firewall Management", adminOnly: true, execute: async (m, a, c) => { const fw = firewallCommands[0]; await fw.execute(m, ["add", ...a], c); } },
  { name: "fw-remove", description: "Remove firewall rule", usage: "!fw-remove <id>", aliases: ["removerule", "delrule"], category: "Firewall Management", adminOnly: true, execute: async (m, a, c) => { const fw = firewallCommands[0]; await fw.execute(m, ["remove", ...a], c); } },
  { name: "fw-enable", description: "Enable firewall rule", usage: "!fw-enable <id>", category: "Firewall Management", adminOnly: true, execute: async (m, a, c) => { const fw = firewallCommands[0]; await fw.execute(m, ["enable", ...a], c); } },
  { name: "fw-disable", description: "Disable firewall rule", usage: "!fw-disable <id>", category: "Firewall Management", adminOnly: true, execute: async (m, a, c) => { const fw = firewallCommands[0]; await fw.execute(m, ["disable", ...a], c); } },
];

// ── NETWORK COMMANDS ───────────────────────────────────────────────────────
export const networkCommands: Command[] = [
  {
    name: "network",
    description: "Network management",
    usage: "!network [list|create|delete|info|update|enable|disable]",
    aliases: ["net", "networks"],
    category: "Network Management",
    adminOnly: true,
    execute: async (message: Message, args: string[], _client: Client) => {
      if (!await requirePerm(message, "admin")) { await message.reply({ embeds: [errorEmbed("Access Denied", "Admin required.")] }); return; }
      if (args.length === 0) { await message.reply({ embeds: [infoEmbed("Network Manager", "!network [list|create|delete|info|update|enable|disable]")] }); return; }
      const sub = args[0].toLowerCase();
      switch (sub) {
        case "list": {
          const nets = await db.select().from(networksTable);
          const items = nets.map((n, i) => {
            const icon = n.isActive ? "🟢" : "🔴";
            return `\`${i + 1}\` ${icon} **${n.name}** | ${n.type.toUpperCase()} | CIDR: ${n.cidr ?? "N/A"} | VLAN: ${n.vlanId ?? "N/A"} | Node: ${n.nodeId ?? "N/A"}`;
          });
          if (items.length === 0) { await message.reply({ embeds: [infoEmbed("No Networks", "No networks configured.")] }); return; }
          await paginate(message, { items, title: `Networks (${nets.length})` });
          break;
        }
        case "create": {
          const [name, type, cidr] = args.slice(1);
          if (!name || !type) { await message.reply({ embeds: [errorEmbed("Usage", "!network create <name> <bridge|vlan|nat> [cidr]")] }); return; }
          const [net] = await db.insert(networksTable).values({ name, type, cidr }).returning();
          await message.reply({ embeds: [successEmbed("Network Created", `Network **${net.name}** created.`, [{ name: "Type", value: net.type, inline: true }, { name: "CIDR", value: net.cidr ?? "N/A", inline: true }])] });
          break;
        }
        case "delete": {
          const id = parseInt(args[1]);
          if (isNaN(id)) { await message.reply({ embeds: [errorEmbed("Usage", "!network delete <id>")] }); return; }
          const [net] = await db.select().from(networksTable).where(eq(networksTable.id, id));
          if (!net) { await message.reply({ embeds: [errorEmbed("Not Found", `Network #${id} not found.`)] }); return; }
          const confirmed = await confirmAction(message, `Delete network **${net.name}**?`);
          if (!confirmed) { await message.reply({ embeds: [infoEmbed("Cancelled", "Network deletion cancelled.")] }); return; }
          await db.delete(networksTable).where(eq(networksTable.id, id));
          await message.reply({ embeds: [successEmbed("Network Deleted", `Network **${net.name}** deleted.`)] });
          break;
        }
        case "info": {
          const id = parseInt(args[1]);
          if (isNaN(id)) { await message.reply({ embeds: [errorEmbed("Usage", "!network info <id>")] }); return; }
          const [net] = await db.select().from(networksTable).where(eq(networksTable.id, id));
          if (!net) { await message.reply({ embeds: [errorEmbed("Not Found", `Network #${id} not found.`)] }); return; }
          await message.reply({ embeds: [infoEmbed(`Network — ${net.name}`, "Network details:", [
            { name: "Type", value: net.type.toUpperCase(), inline: true },
            { name: "CIDR", value: net.cidr ?? "N/A", inline: true },
            { name: "Gateway", value: net.gateway ?? "N/A", inline: true },
            { name: "DNS1", value: net.dns1 ?? "N/A", inline: true },
            { name: "DNS2", value: net.dns2 ?? "N/A", inline: true },
            { name: "VLAN ID", value: String(net.vlanId ?? "N/A"), inline: true },
            { name: "Node", value: String(net.nodeId ?? "N/A"), inline: true },
            { name: "Active", value: net.isActive ? "Yes" : "No", inline: true },
          ])] });
          break;
        }
        default:
          await message.reply({ embeds: [errorEmbed("Unknown", `Unknown: ${sub}`)] });
      }
    },
  },
  { name: "net-list", description: "List networks", usage: "!net-list", aliases: ["netlist"], category: "Network Management", adminOnly: true, execute: async (m, _a, c) => { await networkCommands[0].execute(m, ["list"], c); } },
  { name: "net-create", description: "Create network", usage: "!net-create <name> <type> [cidr]", aliases: ["createnet", "addnet"], category: "Network Management", adminOnly: true, execute: async (m, a, c) => { await networkCommands[0].execute(m, ["create", ...a], c); } },
  { name: "net-delete", description: "Delete network", usage: "!net-delete <id>", aliases: ["deletenet"], category: "Network Management", adminOnly: true, execute: async (m, a, c) => { await networkCommands[0].execute(m, ["delete", ...a], c); } },
  { name: "net-info", description: "Network info", usage: "!net-info <id>", aliases: ["netinfo"], category: "Network Management", adminOnly: true, execute: async (m, a, c) => { await networkCommands[0].execute(m, ["info", ...a], c); } },
];

// ── ALLOCATION COMMANDS ────────────────────────────────────────────────────
export const allocationCommands: Command[] = [
  {
    name: "allocation",
    description: "Port allocation management",
    usage: "!allocation [list|add|remove|assign|unassign|info|free]",
    aliases: ["alloc", "allocations", "port"],
    category: "Allocation Management",
    adminOnly: true,
    execute: async (message: Message, args: string[], _client: Client) => {
      if (!await requirePerm(message, "admin")) { await message.reply({ embeds: [errorEmbed("Access Denied", "Admin required.")] }); return; }
      if (args.length === 0) args = ["list"];
      const sub = args[0].toLowerCase();
      switch (sub) {
        case "list": {
          const allocs = await db.select().from(allocationsTable).orderBy(allocationsTable.nodeId);
          const items = allocs.map((a, i) => {
            const icon = a.isAssigned ? "🔴" : "🟢";
            return `\`${String(i + 1).padStart(3, "0")}\` ${icon} **${a.ipAddress}:${a.port}** | Node: ${a.nodeId} | ${a.isAssigned ? `Server #${a.serverId}` : "Free"}${a.alias ? ` (${a.alias})` : ""}`;
          });
          if (items.length === 0) { await message.reply({ embeds: [infoEmbed("No Allocations", "No allocations configured.")] }); return; }
          await paginate(message, { items, title: `Allocations (${allocs.length})` });
          break;
        }
        case "free": {
          const allocs = await db.select().from(allocationsTable).where(eq(allocationsTable.isAssigned, false));
          const items = allocs.map((a, i) => `\`${i + 1}\` 🟢 **${a.ipAddress}:${a.port}** | Node #${a.nodeId} | ID: ${a.id}`);
          if (items.length === 0) { await message.reply({ embeds: [warningEmbed("No Free Allocations", "All allocations are currently assigned.")] }); return; }
          await paginate(message, { items, title: `Free Allocations (${allocs.length})` });
          break;
        }
        case "add": {
          const [nodeId, ip, portStr] = args.slice(1);
          if (!nodeId || !ip || !portStr) { await message.reply({ embeds: [errorEmbed("Usage", "!allocation add <nodeId> <ip> <port>")] }); return; }
          const [alloc] = await db.insert(allocationsTable).values({ nodeId: parseInt(nodeId), ipAddress: ip, port: parseInt(portStr) }).returning();
          await message.reply({ embeds: [successEmbed("Allocation Added", `${ip}:${portStr} added to Node #${nodeId}. ID: ${alloc.id}`)] });
          break;
        }
        case "remove":
        case "delete": {
          const id = parseInt(args[1]);
          if (isNaN(id)) { await message.reply({ embeds: [errorEmbed("Usage", "!allocation remove <id>")] }); return; }
          const [alloc] = await db.select().from(allocationsTable).where(eq(allocationsTable.id, id));
          if (!alloc) { await message.reply({ embeds: [errorEmbed("Not Found", `Allocation #${id} not found.`)] }); return; }
          if (alloc.isAssigned) { await message.reply({ embeds: [warningEmbed("Cannot Remove", `Allocation ${alloc.ipAddress}:${alloc.port} is currently in use.`)] }); return; }
          await db.delete(allocationsTable).where(eq(allocationsTable.id, id));
          await message.reply({ embeds: [successEmbed("Allocation Removed", `${alloc.ipAddress}:${alloc.port} removed.`)] });
          break;
        }
        default:
          await message.reply({ embeds: [errorEmbed("Unknown", `Unknown: ${sub}`)] });
      }
    },
  },
  { name: "alloc-list", description: "List allocations", usage: "!alloc-list", aliases: ["alloclist"], category: "Allocation Management", adminOnly: true, execute: async (m, a, c) => { await allocationCommands[0].execute(m, ["list"], c); } },
  { name: "alloc-free", description: "List free allocations", usage: "!alloc-free", aliases: ["freealloc", "freeports"], category: "Allocation Management", adminOnly: true, execute: async (m, a, c) => { await allocationCommands[0].execute(m, ["free"], c); } },
  { name: "alloc-add", description: "Add allocation", usage: "!alloc-add <nodeId> <ip> <port>", aliases: ["addalloc", "addport"], category: "Allocation Management", adminOnly: true, execute: async (m, a, c) => { await allocationCommands[0].execute(m, ["add", ...a], c); } },
  { name: "alloc-remove", description: "Remove allocation", usage: "!alloc-remove <id>", aliases: ["removealloc", "delport"], category: "Allocation Management", adminOnly: true, execute: async (m, a, c) => { await allocationCommands[0].execute(m, ["remove", ...a], c); } },
];

// ── EGG & NEST COMMANDS ───────────────────────────────────────────────────
export const eggNestCommands: Command[] = [
  {
    name: "egg",
    description: "Egg management (Pterodactyl server types)",
    usage: "!egg [list|info|create|update|delete|enable|disable]",
    aliases: ["eggs"],
    category: "Egg Management",
    adminOnly: true,
    execute: async (message: Message, args: string[], _client: Client) => {
      if (!await requirePerm(message, "admin")) { await message.reply({ embeds: [errorEmbed("Access Denied", "Admin required.")] }); return; }
      if (args.length === 0) args = ["list"];
      const sub = args[0].toLowerCase();
      switch (sub) {
        case "list": {
          const eggs = await db.select().from(eggsTable).orderBy(eggsTable.nestId);
          const items = eggs.map((e, i) => {
            const icon = e.isActive ? "🟢" : "🔴";
            return `\`${String(i + 1).padStart(2, "0")}\` ${icon} **${e.name}** | Nest #${e.nestId} | Docker: ${e.dockerImage ?? "N/A"} | ID: ${e.id}`;
          });
          if (items.length === 0) { await message.reply({ embeds: [infoEmbed("No Eggs", "No eggs configured.")] }); return; }
          await paginate(message, { items, title: `Eggs (${eggs.length})` });
          break;
        }
        case "info": {
          const id = parseInt(args[1]);
          if (isNaN(id)) { await message.reply({ embeds: [errorEmbed("Usage", "!egg info <id>")] }); return; }
          const [egg] = await db.select().from(eggsTable).where(eq(eggsTable.id, id));
          if (!egg) { await message.reply({ embeds: [errorEmbed("Not Found", `Egg #${id} not found.`)] }); return; }
          await message.reply({ embeds: [infoEmbed(`Egg — ${egg.name}`, egg.description ?? "No description", [
            { name: "Nest ID", value: String(egg.nestId), inline: true },
            { name: "Docker Image", value: egg.dockerImage ?? "N/A", inline: true },
            { name: "Startup", value: egg.startupCommand ?? "N/A", inline: false },
            { name: "Active", value: egg.isActive ? "Yes" : "No", inline: true },
          ])] });
          break;
        }
        case "create": {
          const nestId = parseInt(args[1]);
          const name = args.slice(2).join(" ");
          if (isNaN(nestId) || !name) { await message.reply({ embeds: [errorEmbed("Usage", "!egg create <nestId> <name>")] }); return; }
          const [egg] = await db.insert(eggsTable).values({ nestId, name }).returning();
          await message.reply({ embeds: [successEmbed("Egg Created", `Egg **${egg.name}** created in Nest #${nestId}. ID: ${egg.id}`)] });
          break;
        }
        case "delete": {
          const id = parseInt(args[1]);
          if (isNaN(id)) { await message.reply({ embeds: [errorEmbed("Usage", "!egg delete <id>")] }); return; }
          const [egg] = await db.select().from(eggsTable).where(eq(eggsTable.id, id));
          if (!egg) { await message.reply({ embeds: [errorEmbed("Not Found", `Egg #${id} not found.`)] }); return; }
          await db.delete(eggsTable).where(eq(eggsTable.id, id));
          await message.reply({ embeds: [successEmbed("Egg Deleted", `Egg **${egg.name}** deleted.`)] });
          break;
        }
        default:
          await message.reply({ embeds: [errorEmbed("Unknown", `Unknown: ${sub}`)] });
      }
    },
  },
  {
    name: "nest",
    description: "Nest management (Pterodactyl egg groups)",
    usage: "!nest [list|info|create|delete|eggs]",
    aliases: ["nests"],
    category: "Nest Management",
    adminOnly: true,
    execute: async (message: Message, args: string[], _client: Client) => {
      if (!await requirePerm(message, "admin")) { await message.reply({ embeds: [errorEmbed("Access Denied", "Admin required.")] }); return; }
      if (args.length === 0) args = ["list"];
      const sub = args[0].toLowerCase();
      switch (sub) {
        case "list": {
          const nests = await db.select().from(nestsTable);
          const items = nests.map((n, i) => `\`${i + 1}\` **${n.name}** | ${n.eggCount} eggs | ${n.description ?? "No description"} | ID: ${n.id}`);
          if (items.length === 0) { await message.reply({ embeds: [infoEmbed("No Nests", "No nests configured.")] }); return; }
          await paginate(message, { items, title: `Nests (${nests.length})` });
          break;
        }
        case "info": {
          const id = parseInt(args[1]);
          if (isNaN(id)) { await message.reply({ embeds: [errorEmbed("Usage", "!nest info <id>")] }); return; }
          const [nest] = await db.select().from(nestsTable).where(eq(nestsTable.id, id));
          if (!nest) { await message.reply({ embeds: [errorEmbed("Not Found", `Nest #${id} not found.`)] }); return; }
          const eggs = await db.select().from(eggsTable).where(eq(eggsTable.nestId, id));
          await message.reply({ embeds: [infoEmbed(`Nest — ${nest.name}`, nest.description ?? "No description", [
            { name: "Egg Count", value: String(eggs.length), inline: true },
            { name: "Eggs", value: eggs.map(e => e.name).join(", ") || "None", inline: false },
          ])] });
          break;
        }
        case "create": {
          const name = args.slice(1).join(" ");
          if (!name) { await message.reply({ embeds: [errorEmbed("Usage", "!nest create <name>")] }); return; }
          const [nest] = await db.insert(nestsTable).values({ name }).returning();
          await message.reply({ embeds: [successEmbed("Nest Created", `Nest **${nest.name}** created. ID: ${nest.id}`)] });
          break;
        }
        case "delete": {
          const id = parseInt(args[1]);
          if (isNaN(id)) { await message.reply({ embeds: [errorEmbed("Usage", "!nest delete <id>")] }); return; }
          const [nest] = await db.select().from(nestsTable).where(eq(nestsTable.id, id));
          if (!nest) { await message.reply({ embeds: [errorEmbed("Not Found", `Nest #${id} not found.`)] }); return; }
          await db.delete(nestsTable).where(eq(nestsTable.id, id));
          await message.reply({ embeds: [successEmbed("Nest Deleted", `Nest **${nest.name}** deleted.`)] });
          break;
        }
        default:
          await message.reply({ embeds: [errorEmbed("Unknown", `Unknown: ${sub}`)] });
      }
    },
  },
  { name: "egg-list", description: "List eggs", usage: "!egg-list", aliases: ["eggslist", "listeggs"], category: "Egg Management", adminOnly: true, execute: async (m, a, c) => { await eggNestCommands[0].execute(m, ["list"], c); } },
  { name: "egg-info", description: "Egg details", usage: "!egg-info <id>", aliases: ["egginfo"], category: "Egg Management", adminOnly: true, execute: async (m, a, c) => { await eggNestCommands[0].execute(m, ["info", ...a], c); } },
  { name: "egg-create", description: "Create an egg", usage: "!egg-create <nestId> <name>", aliases: ["createegg", "addegg"], category: "Egg Management", adminOnly: true, execute: async (m, a, c) => { await eggNestCommands[0].execute(m, ["create", ...a], c); } },
  { name: "egg-delete", description: "Delete an egg", usage: "!egg-delete <id>", aliases: ["deleteegg"], category: "Egg Management", adminOnly: true, execute: async (m, a, c) => { await eggNestCommands[0].execute(m, ["delete", ...a], c); } },
  { name: "nest-list", description: "List nests", usage: "!nest-list", aliases: ["nestslist", "listnests"], category: "Nest Management", adminOnly: true, execute: async (m, _a, c) => { await eggNestCommands[1].execute(m, ["list"], c); } },
  { name: "nest-info", description: "Nest details", usage: "!nest-info <id>", aliases: ["nestinfo"], category: "Nest Management", adminOnly: true, execute: async (m, a, c) => { await eggNestCommands[1].execute(m, ["info", ...a], c); } },
  { name: "nest-create", description: "Create a nest", usage: "!nest-create <name>", aliases: ["createnest", "addnest"], category: "Nest Management", adminOnly: true, execute: async (m, a, c) => { await eggNestCommands[1].execute(m, ["create", ...a], c); } },
];

// ── DATABASE COMMANDS ─────────────────────────────────────────────────────
export const databaseCommands: Command[] = [
  {
    name: "db",
    description: "Server database management",
    usage: "!db [list|create|delete|info|reset-password]",
    aliases: ["database", "databases"],
    category: "Database Management",
    execute: async (message: Message, args: string[], _client: Client) => {
      const user = await getOrCreateUser(message.author.id, message.author.username);
      const isAdmin = await requirePerm(message, "admin");
      if (args.length === 0) args = ["list"];
      const sub = args[0].toLowerCase();
      switch (sub) {
        case "list": {
          const serverId = args[1] ? parseInt(args[1]) : undefined;
          const query = serverId ? await db.select().from(serverDatabasesTable).where(eq(serverDatabasesTable.serverId, serverId)) : await db.select().from(serverDatabasesTable);
          const items = query.map((d, i) => {
            const icon = d.isActive ? "🟢" : "🔴";
            return `\`${i + 1}\` ${icon} **${d.name}** | ${d.host ?? "local"}:${d.port} | Server #${d.serverId} | ID: ${d.id}`;
          });
          if (items.length === 0) { await message.reply({ embeds: [infoEmbed("No Databases", "No server databases found.")] }); return; }
          await paginate(message, { items, title: `Server Databases (${query.length})` });
          break;
        }
        case "create": {
          const [serverIdStr, name] = args.slice(1);
          const serverId = parseInt(serverIdStr);
          if (isNaN(serverId) || !name) { await message.reply({ embeds: [errorEmbed("Usage", "!db create <serverId> <name>")] }); return; }
          const [dbRecord] = await db.insert(serverDatabasesTable).values({ serverId, name, port: 3306 }).returning();
          await message.reply({ embeds: [successEmbed("Database Created", `Database **${dbRecord.name}** created for Server #${serverId}. ID: ${dbRecord.id}`)] });
          break;
        }
        case "delete": {
          if (!isAdmin) { await message.reply({ embeds: [errorEmbed("Access Denied", "Admin required.")] }); return; }
          const id = parseInt(args[1]);
          if (isNaN(id)) { await message.reply({ embeds: [errorEmbed("Usage", "!db delete <id>")] }); return; }
          const [dbRecord] = await db.select().from(serverDatabasesTable).where(eq(serverDatabasesTable.id, id));
          if (!dbRecord) { await message.reply({ embeds: [errorEmbed("Not Found", `Database #${id} not found.`)] }); return; }
          await db.delete(serverDatabasesTable).where(eq(serverDatabasesTable.id, id));
          await message.reply({ embeds: [successEmbed("Database Deleted", `Database **${dbRecord.name}** deleted.`)] });
          break;
        }
        default:
          await message.reply({ embeds: [errorEmbed("Unknown", `Unknown: ${sub}`)] });
      }
    },
  },
  { name: "db-list", description: "List server databases", usage: "!db-list [serverId]", aliases: ["dblist", "listdbs"], category: "Database Management", execute: async (m, a, c) => { await databaseCommands[0].execute(m, ["list", ...a], c); } },
  { name: "db-create", description: "Create server database", usage: "!db-create <serverId> <name>", aliases: ["createdb", "adddb"], category: "Database Management", execute: async (m, a, c) => { await databaseCommands[0].execute(m, ["create", ...a], c); } },
  { name: "db-delete", description: "Delete server database", usage: "!db-delete <id>", aliases: ["deletedb", "dropdb"], category: "Database Management", adminOnly: true, execute: async (m, a, c) => { await databaseCommands[0].execute(m, ["delete", ...a], c); } },
];
