import { type Message, type Client, ChannelType, PermissionFlagsBits } from "discord.js";
import { db } from "@workspace/db";
import { ticketsTable, usersTable, auditLogsTable } from "@workspace/db";
import { eq, and, count, ne } from "drizzle-orm";
import type { Command } from "../types.js";
import { successEmbed, errorEmbed, infoEmbed, warningEmbed, SEPARATOR } from "../utils/embed.js";
import { paginate, confirmAction } from "../utils/pagination.js";
import { getOrCreateUser, requirePerm } from "../utils/permissions.js";

function generateTicketNumber(): string {
  return `TKT-${Date.now().toString(36).toUpperCase().slice(-6)}`;
}

const ticketCommand: Command = {
  name: "ticket",
  description: "Support ticket management",
  usage: "!ticket [open|close|list|info|assign|unassign|priority|category|status|add|remove|rename|lock|unlock|archive|stats|note|escalate|transfer|delete|reopen|view]",
  aliases: ["tkt", "support"],
  category: "Ticket Management",
  execute: async (message: Message, args: string[], _client: Client) => {
    if (args.length === 0) {
      await message.reply({ embeds: [infoEmbed("Ticket Manager", "Use !ticket <subcommand>", [
        { name: `${SEPARATOR}\nSubcommands\n${SEPARATOR}`, value: "open, close, list, info, assign, unassign, priority, category, status, add, remove, rename, lock, unlock, archive, stats, note, escalate, transfer, delete, reopen" }
      ])] });
      return;
    }
    const sub = args[0].toLowerCase();
    const rest = args.slice(1);
    const user = await getOrCreateUser(message.author.id, message.author.username);
    const isAdmin = await requirePerm(message, "admin");
    const isStaff = await requirePerm(message, "staff");
    await handleTicketSub(message, sub, rest, user, isAdmin, isStaff);
  },
};

async function handleTicketSub(message: Message, sub: string, args: string[], user: { id: number }, isAdmin: boolean, isStaff: boolean): Promise<void> {
  switch (sub) {
    case "open":
    case "new":
    case "create": {
      const title = args.slice(0).join(" ");
      if (!title) { await message.reply({ embeds: [errorEmbed("Usage", "!ticket open <title>")] }); return; }
      const existing = await db.select().from(ticketsTable).where(and(eq(ticketsTable.userId, user.id), ne(ticketsTable.status, "closed")));
      if (existing.length >= 3 && !isAdmin) {
        await message.reply({ embeds: [warningEmbed("Ticket Limit", "You already have 3 open tickets. Please close one before opening another.")] });
        return;
      }
      const [ticket] = await db.insert(ticketsTable).values({
        ticketNumber: generateTicketNumber(),
        title,
        description: "Opened via Discord bot",
        status: "open",
        priority: "normal",
        category: "general",
        userId: user.id,
        guildId: message.guild?.id ? undefined : undefined,
      }).returning();
      await db.insert(auditLogsTable).values({ userId: user.id, discordId: message.author.id, action: "ticket.open", resourceType: "ticket", resourceId: ticket.id, details: `Opened: ${title}` });
      await message.reply({ embeds: [successEmbed("Ticket Opened", `Your support ticket has been created.`, [
        { name: "Ticket Number", value: ticket.ticketNumber, inline: true },
        { name: "Title", value: ticket.title, inline: true },
        { name: "Status", value: "OPEN", inline: true },
        { name: "Priority", value: ticket.priority.toUpperCase(), inline: true },
      ])] });
      break;
    }

    case "close": {
      const id = parseInt(args[0]);
      if (isNaN(id)) { await message.reply({ embeds: [errorEmbed("Usage", "!ticket close <id>")] }); return; }
      const [ticket] = await db.select().from(ticketsTable).where(eq(ticketsTable.id, id));
      if (!ticket) { await message.reply({ embeds: [errorEmbed("Not Found", `Ticket #${id} not found.`)] }); return; }
      if (!isAdmin && !isStaff && ticket.userId !== user.id) { await message.reply({ embeds: [errorEmbed("Access Denied", "You cannot close this ticket.")] }); return; }
      if (ticket.status === "closed") { await message.reply({ embeds: [warningEmbed("Already Closed", `Ticket **${ticket.ticketNumber}** is already closed.`)] }); return; }
      await db.update(ticketsTable).set({ status: "closed", closedAt: new Date(), closedById: message.author.id }).where(eq(ticketsTable.id, id));
      await message.reply({ embeds: [successEmbed("Ticket Closed", `Ticket **${ticket.ticketNumber}** — **${ticket.title}** has been closed.`)] });
      break;
    }

    case "reopen": {
      if (!isAdmin && !isStaff) { await message.reply({ embeds: [errorEmbed("Access Denied", "Staff permissions required.")] }); return; }
      const id = parseInt(args[0]);
      if (isNaN(id)) { await message.reply({ embeds: [errorEmbed("Usage", "!ticket reopen <id>")] }); return; }
      const [ticket] = await db.select().from(ticketsTable).where(eq(ticketsTable.id, id));
      if (!ticket) { await message.reply({ embeds: [errorEmbed("Not Found", `Ticket #${id} not found.`)] }); return; }
      await db.update(ticketsTable).set({ status: "open", closedAt: null, closedById: null }).where(eq(ticketsTable.id, id));
      await message.reply({ embeds: [successEmbed("Ticket Reopened", `Ticket **${ticket.ticketNumber}** reopened.`)] });
      break;
    }

    case "list": {
      const targetList = isAdmin || isStaff
        ? await db.select().from(ticketsTable).orderBy(ticketsTable.createdAt)
        : await db.select().from(ticketsTable).where(eq(ticketsTable.userId, user.id)).orderBy(ticketsTable.createdAt);
      if (targetList.length === 0) { await message.reply({ embeds: [infoEmbed("No Tickets", "No tickets found.")] }); return; }
      const items = targetList.map((t, i) => {
        const statusIcon = t.status === "open" ? "🔓" : t.status === "closed" ? "🔒" : t.status === "in_progress" ? "🔨" : "📋";
        const priorityIcon = t.priority === "urgent" ? "🔴" : t.priority === "high" ? "🟠" : t.priority === "normal" ? "🟡" : "🟢";
        return `\`${String(i + 1).padStart(3, "0")}\` ${statusIcon}${priorityIcon} **${t.ticketNumber}** — ${t.title} | ID: ${t.id}`;
      });
      await paginate(message, { items, title: `Tickets (${targetList.length})` });
      break;
    }

    case "info":
    case "view": {
      const id = parseInt(args[0]);
      if (isNaN(id)) { await message.reply({ embeds: [errorEmbed("Usage", "!ticket info <id>")] }); return; }
      const [ticket] = await db.select().from(ticketsTable).where(eq(ticketsTable.id, id));
      if (!ticket) { await message.reply({ embeds: [errorEmbed("Not Found", `Ticket #${id} not found.`)] }); return; }
      if (!isAdmin && !isStaff && ticket.userId !== user.id) { await message.reply({ embeds: [errorEmbed("Access Denied", "You cannot view this ticket.")] }); return; }
      await message.reply({ embeds: [infoEmbed(`Ticket — ${ticket.ticketNumber}`, ticket.description, [
        { name: "Title", value: ticket.title, inline: true },
        { name: "Status", value: ticket.status.toUpperCase(), inline: true },
        { name: "Priority", value: ticket.priority.toUpperCase(), inline: true },
        { name: "Category", value: ticket.category, inline: true },
        { name: "Assignee", value: ticket.assigneeId ? `#${ticket.assigneeId}` : "Unassigned", inline: true },
        { name: "Opened", value: new Date(ticket.createdAt).toLocaleDateString(), inline: true },
        { name: "Closed", value: ticket.closedAt ? new Date(ticket.closedAt).toLocaleDateString() : "Not closed", inline: true },
      ])] });
      break;
    }

    case "assign": {
      if (!isAdmin && !isStaff) { await message.reply({ embeds: [errorEmbed("Access Denied", "Staff permissions required.")] }); return; }
      const id = parseInt(args[0]);
      const mention = message.mentions.users.first();
      if (isNaN(id) || !mention) { await message.reply({ embeds: [errorEmbed("Usage", "!ticket assign <id> <@mention>")] }); return; }
      const [ticket] = await db.select().from(ticketsTable).where(eq(ticketsTable.id, id));
      if (!ticket) { await message.reply({ embeds: [errorEmbed("Not Found", `Ticket #${id} not found.`)] }); return; }
      const [assignee] = await db.select().from(usersTable).where(eq(usersTable.discordId, mention.id));
      if (!assignee) { await message.reply({ embeds: [errorEmbed("Not Found", "Assignee not found in database.")] }); return; }
      await db.update(ticketsTable).set({ assigneeId: assignee.id, status: "in_progress" }).where(eq(ticketsTable.id, id));
      await message.reply({ embeds: [successEmbed("Ticket Assigned", `Ticket **${ticket.ticketNumber}** assigned to **${mention.username}**.`)] });
      break;
    }

    case "unassign": {
      if (!isAdmin && !isStaff) { await message.reply({ embeds: [errorEmbed("Access Denied", "Staff permissions required.")] }); return; }
      const id = parseInt(args[0]);
      if (isNaN(id)) { await message.reply({ embeds: [errorEmbed("Usage", "!ticket unassign <id>")] }); return; }
      await db.update(ticketsTable).set({ assigneeId: null, status: "open" }).where(eq(ticketsTable.id, id));
      await message.reply({ embeds: [successEmbed("Ticket Unassigned", `Ticket #${id} has been unassigned.`)] });
      break;
    }

    case "priority": {
      if (!isAdmin && !isStaff) { await message.reply({ embeds: [errorEmbed("Access Denied", "Staff permissions required.")] }); return; }
      const id = parseInt(args[0]);
      const priority = args[1]?.toLowerCase();
      if (isNaN(id) || !priority) { await message.reply({ embeds: [errorEmbed("Usage", "!ticket priority <id> <low|normal|high|urgent>")] }); return; }
      if (!["low", "normal", "high", "urgent"].includes(priority)) { await message.reply({ embeds: [errorEmbed("Invalid", "Priority: low, normal, high, urgent")]  }); return; }
      const [ticket] = await db.select().from(ticketsTable).where(eq(ticketsTable.id, id));
      if (!ticket) { await message.reply({ embeds: [errorEmbed("Not Found", `Ticket #${id} not found.`)] }); return; }
      await db.update(ticketsTable).set({ priority }).where(eq(ticketsTable.id, id));
      await message.reply({ embeds: [successEmbed("Priority Updated", `Ticket **${ticket.ticketNumber}** priority set to **${priority.toUpperCase()}**.`)] });
      break;
    }

    case "category": {
      const id = parseInt(args[0]);
      const category = args.slice(1).join(" ");
      if (isNaN(id) || !category) { await message.reply({ embeds: [errorEmbed("Usage", "!ticket category <id> <category>")] }); return; }
      const [ticket] = await db.select().from(ticketsTable).where(eq(ticketsTable.id, id));
      if (!ticket) { await message.reply({ embeds: [errorEmbed("Not Found", `Ticket #${id} not found.`)] }); return; }
      if (!isAdmin && !isStaff && ticket.userId !== user.id) { await message.reply({ embeds: [errorEmbed("Access Denied", "You cannot edit this ticket.")] }); return; }
      await db.update(ticketsTable).set({ category }).where(eq(ticketsTable.id, id));
      await message.reply({ embeds: [successEmbed("Category Updated", `Ticket **${ticket.ticketNumber}** category set to **${category}**.`)] });
      break;
    }

    case "escalate": {
      const id = parseInt(args[0]);
      if (isNaN(id)) { await message.reply({ embeds: [errorEmbed("Usage", "!ticket escalate <id>")] }); return; }
      const [ticket] = await db.select().from(ticketsTable).where(eq(ticketsTable.id, id));
      if (!ticket) { await message.reply({ embeds: [errorEmbed("Not Found", `Ticket #${id} not found.`)] }); return; }
      if (!isAdmin && !isStaff && ticket.userId !== user.id) { await message.reply({ embeds: [errorEmbed("Access Denied", "You cannot escalate this ticket.")] }); return; }
      await db.update(ticketsTable).set({ priority: "urgent" }).where(eq(ticketsTable.id, id));
      await message.reply({ embeds: [warningEmbed("Ticket Escalated", `Ticket **${ticket.ticketNumber}** has been escalated to **URGENT** priority.`)] });
      break;
    }

    case "delete": {
      if (!isAdmin) { await message.reply({ embeds: [errorEmbed("Access Denied", "Admin permissions required.")] }); return; }
      const id = parseInt(args[0]);
      if (isNaN(id)) { await message.reply({ embeds: [errorEmbed("Usage", "!ticket delete <id>")] }); return; }
      const [ticket] = await db.select().from(ticketsTable).where(eq(ticketsTable.id, id));
      if (!ticket) { await message.reply({ embeds: [errorEmbed("Not Found", `Ticket #${id} not found.`)] }); return; }
      const confirmed = await confirmAction(message, `Permanently delete ticket **${ticket.ticketNumber}**?`);
      if (!confirmed) { await message.reply({ embeds: [infoEmbed("Cancelled", "Ticket deletion cancelled.")] }); return; }
      await db.delete(ticketsTable).where(eq(ticketsTable.id, id));
      await message.reply({ embeds: [successEmbed("Ticket Deleted", `Ticket **${ticket.ticketNumber}** deleted.`)] });
      break;
    }

    case "stats": {
      if (!isAdmin && !isStaff) { await message.reply({ embeds: [errorEmbed("Access Denied", "Staff permissions required.")] }); return; }
      const [total] = await db.select({ count: count() }).from(ticketsTable);
      const [open] = await db.select({ count: count() }).from(ticketsTable).where(eq(ticketsTable.status, "open"));
      const [inProgress] = await db.select({ count: count() }).from(ticketsTable).where(eq(ticketsTable.status, "in_progress"));
      const [closed] = await db.select({ count: count() }).from(ticketsTable).where(eq(ticketsTable.status, "closed"));
      const [urgent] = await db.select({ count: count() }).from(ticketsTable).where(eq(ticketsTable.priority, "urgent"));
      await message.reply({ embeds: [infoEmbed("Ticket Statistics", "Support ticket overview:", [
        { name: "Total Tickets", value: String(total?.count ?? 0), inline: true },
        { name: "Open", value: String(open?.count ?? 0), inline: true },
        { name: "In Progress", value: String(inProgress?.count ?? 0), inline: true },
        { name: "Closed", value: String(closed?.count ?? 0), inline: true },
        { name: "Urgent", value: String(urgent?.count ?? 0), inline: true },
      ])] });
      break;
    }

    default:
      await message.reply({ embeds: [errorEmbed("Unknown Subcommand", `Unknown: **${sub}**`)] });
  }
}

export const ticketCommands: Command[] = [
  ticketCommand,
  { name: "new-ticket", description: "Open a new support ticket", usage: "!new-ticket <title>", aliases: ["newticket", "openticket"], category: "Ticket Management", execute: async (m, a, c) => ticketCommand.execute(m, ["open", ...a], c) },
  { name: "close-ticket", description: "Close a ticket", usage: "!close-ticket <id>", aliases: ["closeticket"], category: "Ticket Management", execute: async (m, a, c) => ticketCommand.execute(m, ["close", ...a], c) },
  { name: "ticket-list", description: "List tickets", usage: "!ticket-list", aliases: ["tickets"], category: "Ticket Management", execute: async (m, a, c) => ticketCommand.execute(m, ["list", ...a], c) },
  { name: "ticket-info", description: "View ticket details", usage: "!ticket-info <id>", aliases: ["ticketinfo"], category: "Ticket Management", execute: async (m, a, c) => ticketCommand.execute(m, ["info", ...a], c) },
  { name: "ticket-assign", description: "Assign a ticket", usage: "!ticket-assign <id> <@staff>", aliases: ["assignticket"], category: "Ticket Management", staffOnly: true, execute: async (m, a, c) => ticketCommand.execute(m, ["assign", ...a], c) },
  { name: "ticket-priority", description: "Set ticket priority", usage: "!ticket-priority <id> <priority>", aliases: ["ticketpriority"], category: "Ticket Management", staffOnly: true, execute: async (m, a, c) => ticketCommand.execute(m, ["priority", ...a], c) },
  { name: "ticket-stats", description: "Ticket statistics", usage: "!ticket-stats", aliases: ["ticketstats"], category: "Ticket Management", staffOnly: true, execute: async (m, a, c) => ticketCommand.execute(m, ["stats", ...a], c) },
  { name: "ticket-escalate", description: "Escalate a ticket to urgent", usage: "!ticket-escalate <id>", aliases: ["escalate"], category: "Ticket Management", execute: async (m, a, c) => ticketCommand.execute(m, ["escalate", ...a], c) },
  { name: "ticket-close", description: "Close a ticket (alias)", usage: "!ticket-close <id>", category: "Ticket Management", execute: async (m, a, c) => ticketCommand.execute(m, ["close", ...a], c) },
  { name: "ticket-reopen", description: "Reopen a closed ticket", usage: "!ticket-reopen <id>", aliases: ["reopen"], category: "Ticket Management", staffOnly: true, execute: async (m, a, c) => ticketCommand.execute(m, ["reopen", ...a], c) },
  { name: "ticket-delete", description: "Delete a ticket permanently", usage: "!ticket-delete <id>", category: "Ticket Management", adminOnly: true, execute: async (m, a, c) => ticketCommand.execute(m, ["delete", ...a], c) },
  { name: "ticket-category", description: "Set ticket category", usage: "!ticket-category <id> <category>", category: "Ticket Management", execute: async (m, a, c) => ticketCommand.execute(m, ["category", ...a], c) },
];

export default ticketCommands;
