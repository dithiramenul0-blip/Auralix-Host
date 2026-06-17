import { type Message, type Client } from "discord.js";
import { db } from "@workspace/db";
import { billingTable, subscriptionsTable, usersTable, auditLogsTable } from "@workspace/db";
import { eq, and, sum, count, desc } from "drizzle-orm";
import type { Command } from "../types.js";
import { successEmbed, errorEmbed, infoEmbed, warningEmbed, SEPARATOR } from "../utils/embed.js";
import { paginate } from "../utils/pagination.js";
import { getOrCreateUser, requirePerm } from "../utils/permissions.js";

const PLANS: Record<string, { ramMb: number; cpuPercent: number; diskMb: number; serverLimit: number; backupLimit: number; price: number }> = {
  starter: { ramMb: 1024, cpuPercent: 100, diskMb: 10240, serverLimit: 1, backupLimit: 2, price: 3.99 },
  basic: { ramMb: 2048, cpuPercent: 200, diskMb: 20480, serverLimit: 2, backupLimit: 5, price: 7.99 },
  pro: { ramMb: 4096, cpuPercent: 400, diskMb: 40960, serverLimit: 5, backupLimit: 10, price: 14.99 },
  business: { ramMb: 8192, cpuPercent: 800, diskMb: 81920, serverLimit: 10, backupLimit: 20, price: 29.99 },
  enterprise: { ramMb: 16384, cpuPercent: 1600, diskMb: 163840, serverLimit: 25, backupLimit: 50, price: 59.99 },
  unlimited: { ramMb: 32768, cpuPercent: 3200, diskMb: 327680, serverLimit: 999, backupLimit: 999, price: 99.99 },
};

const billingCommand: Command = {
  name: "billing",
  description: "Billing and subscription management",
  usage: "!billing [info|invoices|pay|subscribe|cancel|upgrade|downgrade|plans|credits|history|invoice|renew|pause|resume]",
  aliases: ["bill", "payment"],
  category: "Billing",
  execute: async (message: Message, args: string[], _client: Client) => {
    if (args.length === 0) args = ["info"];
    const sub = args[0].toLowerCase();
    const rest = args.slice(1);
    const user = await getOrCreateUser(message.author.id, message.author.username);
    const isAdmin = await requirePerm(message, "admin");
    await handleBillingSub(message, sub, rest, user, isAdmin);
  },
};

async function handleBillingSub(message: Message, sub: string, args: string[], user: { id: number; credits: unknown }, isAdmin: boolean): Promise<void> {
  switch (sub) {
    case "info": {
      const [activeSub] = await db.select().from(subscriptionsTable).where(and(eq(subscriptionsTable.userId, user.id), eq(subscriptionsTable.status, "active")));
      const [invoiceCount] = await db.select({ count: count() }).from(billingTable).where(eq(billingTable.userId, user.id));
      await message.reply({ embeds: [infoEmbed("Billing Overview", "Your billing and subscription details:", [
        { name: "Current Plan", value: activeSub?.planName ?? "No active plan", inline: true },
        { name: "Credits", value: String(user.credits), inline: true },
        { name: "Status", value: activeSub?.status?.toUpperCase() ?? "N/A", inline: true },
        { name: "Price", value: activeSub ? `$${activeSub.price}/mo` : "N/A", inline: true },
        { name: "Renews", value: activeSub?.renewsAt ? new Date(activeSub.renewsAt).toLocaleDateString() : "N/A", inline: true },
        { name: "Total Invoices", value: String(invoiceCount?.count ?? 0), inline: true },
      ])] });
      break;
    }

    case "plans": {
      const planItems = Object.entries(PLANS).map(([name, plan]) =>
        `**${name.toUpperCase()}** — $${plan.price}/mo | ${plan.ramMb / 1024}GB RAM | ${plan.cpuPercent}% CPU | ${plan.diskMb / 1024}GB Disk | ${plan.serverLimit} servers | ${plan.backupLimit} backups`
      );
      await paginate(message, { items: planItems, title: "Available Plans" });
      break;
    }

    case "subscribe": {
      const planName = args[0]?.toLowerCase();
      if (!planName || !PLANS[planName]) {
        await message.reply({ embeds: [errorEmbed("Invalid Plan", `Valid plans: ${Object.keys(PLANS).join(", ")}`)] });
        return;
      }
      const plan = PLANS[planName];
      const [existing] = await db.select().from(subscriptionsTable).where(and(eq(subscriptionsTable.userId, user.id), eq(subscriptionsTable.status, "active")));
      if (existing) {
        await message.reply({ embeds: [warningEmbed("Already Subscribed", `You already have an active plan: **${existing.planName}**. Use \`!billing upgrade\` or \`!billing downgrade\`.`)] });
        return;
      }
      const renewsAt = new Date();
      renewsAt.setMonth(renewsAt.getMonth() + 1);
      const [newSub] = await db.insert(subscriptionsTable).values({
        userId: user.id,
        planName: planName.charAt(0).toUpperCase() + planName.slice(1),
        planId: planName,
        status: "active",
        ramMb: plan.ramMb,
        cpuPercent: plan.cpuPercent,
        diskMb: plan.diskMb,
        serverLimit: plan.serverLimit,
        backupLimit: plan.backupLimit,
        price: String(plan.price),
        renewsAt,
      }).returning();
      await db.insert(billingTable).values({ userId: user.id, amount: String(plan.price), description: `${planName} plan subscription`, type: "subscription", status: "paid" });
      await db.insert(auditLogsTable).values({ userId: user.id, discordId: message.author.id, action: "billing.subscribe", resourceType: "subscription", resourceId: newSub.id, details: `Subscribed to ${planName}` });
      await message.reply({ embeds: [successEmbed("Subscription Active", `You are now subscribed to the **${planName.toUpperCase()}** plan!`, [
        { name: "RAM", value: `${plan.ramMb / 1024} GB`, inline: true },
        { name: "CPU", value: `${plan.cpuPercent}%`, inline: true },
        { name: "Disk", value: `${plan.diskMb / 1024} GB`, inline: true },
        { name: "Server Limit", value: String(plan.serverLimit), inline: true },
        { name: "Price", value: `$${plan.price}/month`, inline: true },
        { name: "Renews", value: renewsAt.toLocaleDateString(), inline: true },
      ])] });
      break;
    }

    case "cancel": {
      const [activeSub] = await db.select().from(subscriptionsTable).where(and(eq(subscriptionsTable.userId, user.id), eq(subscriptionsTable.status, "active")));
      if (!activeSub) { await message.reply({ embeds: [warningEmbed("No Subscription", "You have no active subscription to cancel.")] }); return; }
      await db.update(subscriptionsTable).set({ status: "cancelled", cancelledAt: new Date() }).where(eq(subscriptionsTable.id, activeSub.id));
      await message.reply({ embeds: [infoEmbed("Subscription Cancelled", `Your **${activeSub.planName}** plan has been cancelled and will remain active until **${activeSub.renewsAt ? new Date(activeSub.renewsAt).toLocaleDateString() : "end of period"}**.`)] });
      break;
    }

    case "upgrade":
    case "downgrade": {
      const planName = args[0]?.toLowerCase();
      if (!planName || !PLANS[planName]) {
        await message.reply({ embeds: [errorEmbed("Invalid Plan", `Valid plans: ${Object.keys(PLANS).join(", ")}`)] });
        return;
      }
      const plan = PLANS[planName];
      const [activeSub] = await db.select().from(subscriptionsTable).where(and(eq(subscriptionsTable.userId, user.id), eq(subscriptionsTable.status, "active")));
      if (!activeSub) { await message.reply({ embeds: [errorEmbed("No Subscription", "You have no active subscription to change.")] }); return; }
      await db.update(subscriptionsTable).set({
        planName: planName.charAt(0).toUpperCase() + planName.slice(1),
        planId: planName,
        ramMb: plan.ramMb,
        cpuPercent: plan.cpuPercent,
        diskMb: plan.diskMb,
        serverLimit: plan.serverLimit,
        backupLimit: plan.backupLimit,
        price: String(plan.price),
      }).where(eq(subscriptionsTable.id, activeSub.id));
      await message.reply({ embeds: [successEmbed(`Plan ${sub === "upgrade" ? "Upgraded" : "Downgraded"}`, `Your plan has been changed to **${planName.toUpperCase()}**.`, [
        { name: "New RAM", value: `${plan.ramMb / 1024} GB`, inline: true },
        { name: "New CPU", value: `${plan.cpuPercent}%`, inline: true },
        { name: "New Price", value: `$${plan.price}/month`, inline: true },
      ])] });
      break;
    }

    case "invoices":
    case "history": {
      const targetUserId = isAdmin && args[0] ? parseInt(args[0]) : user.id;
      const invoices = await db.select().from(billingTable).where(eq(billingTable.userId, targetUserId)).orderBy(desc(billingTable.createdAt));
      if (invoices.length === 0) { await message.reply({ embeds: [infoEmbed("No Invoices", "No billing records found.")] }); return; }
      const items = invoices.map((inv, i) => {
        const statusIcon = inv.status === "paid" ? "✅" : inv.status === "failed" ? "❌" : "⏳";
        return `\`${String(i + 1).padStart(3, "0")}\` ${statusIcon} **$${inv.amount}** | ${inv.description} | ${inv.type.toUpperCase()} | ${new Date(inv.createdAt).toLocaleDateString()}`;
      });
      await paginate(message, { items, title: `Billing History (${invoices.length})` });
      break;
    }

    case "invoice": {
      const id = parseInt(args[0]);
      if (isNaN(id)) { await message.reply({ embeds: [errorEmbed("Usage", "!billing invoice <id>")] }); return; }
      const [invoice] = await db.select().from(billingTable).where(eq(billingTable.id, id));
      if (!invoice) { await message.reply({ embeds: [errorEmbed("Not Found", `Invoice #${id} not found.`)] }); return; }
      if (!isAdmin && invoice.userId !== user.id) { await message.reply({ embeds: [errorEmbed("Access Denied", "You cannot view this invoice.")] }); return; }
      await message.reply({ embeds: [infoEmbed(`Invoice #${invoice.id}`, invoice.description, [
        { name: "Amount", value: `$${invoice.amount}`, inline: true },
        { name: "Status", value: invoice.status.toUpperCase(), inline: true },
        { name: "Type", value: invoice.type.toUpperCase(), inline: true },
        { name: "Currency", value: invoice.currency, inline: true },
        { name: "Due", value: invoice.dueAt ? new Date(invoice.dueAt).toLocaleDateString() : "N/A", inline: true },
        { name: "Paid", value: invoice.paidAt ? new Date(invoice.paidAt).toLocaleDateString() : "Not paid", inline: true },
      ])] });
      break;
    }

    default:
      await message.reply({ embeds: [errorEmbed("Unknown Subcommand", `Unknown: **${sub}**`)] });
  }
}

const subscribeCommand: Command = {
  name: "subscribe",
  description: "Subscribe to a hosting plan",
  usage: "!subscribe <plan>",
  aliases: ["sub", "plan"],
  category: "Billing",
  execute: async (m, a, c) => billingCommand.execute(m, ["subscribe", ...a], c),
};

export const billingCommands: Command[] = [
  billingCommand,
  subscribeCommand,
  { name: "plans", description: "View available plans", usage: "!plans", aliases: ["pricing"], category: "Billing", execute: async (m, a, c) => billingCommand.execute(m, ["plans"], c) },
  { name: "my-plan", description: "View your current plan", usage: "!my-plan", aliases: ["myplan", "subscription"], category: "Billing", execute: async (m, a, c) => billingCommand.execute(m, ["info"], c) },
  { name: "cancel-plan", description: "Cancel your subscription", usage: "!cancel-plan", aliases: ["cancelplan", "cancelsubscription"], category: "Billing", execute: async (m, a, c) => billingCommand.execute(m, ["cancel"], c) },
  { name: "upgrade-plan", description: "Upgrade your plan", usage: "!upgrade-plan <plan>", aliases: ["upgradeplan", "upgrade"], category: "Billing", execute: async (m, a, c) => billingCommand.execute(m, ["upgrade", ...a], c) },
  { name: "downgrade-plan", description: "Downgrade your plan", usage: "!downgrade-plan <plan>", aliases: ["downgradeplan", "downgrade"], category: "Billing", execute: async (m, a, c) => billingCommand.execute(m, ["downgrade", ...a], c) },
  { name: "invoices", description: "View billing invoices", usage: "!invoices", aliases: ["billing-history"], category: "Billing", execute: async (m, a, c) => billingCommand.execute(m, ["invoices"], c) },
  { name: "invoice", description: "View a specific invoice", usage: "!invoice <id>", category: "Billing", execute: async (m, a, c) => billingCommand.execute(m, ["invoice", ...a], c) },
];

export default billingCommands;
