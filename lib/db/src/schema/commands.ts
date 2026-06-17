import { pgTable, text, serial, timestamp, boolean, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const commandsTable = pgTable("commands", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  description: text("description").notNull(),
  usage: text("usage").notNull(),
  category: text("category").notNull(),
  adminOnly: boolean("admin_only").notNull().default(false),
  staffOnly: boolean("staff_only").notNull().default(false),
  ownerOnly: boolean("owner_only").notNull().default(false),
  aliases: text("aliases").notNull().default(""),
  cooldown: integer("cooldown").notNull().default(3),
  usageCount: integer("usage_count").notNull().default(0),
  isEnabled: boolean("is_enabled").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const commandUsageLogsTable = pgTable("command_usage_logs", {
  id: serial("id").primaryKey(),
  commandName: text("command_name").notNull(),
  userId: integer("user_id"),
  discordId: text("discord_id").notNull(),
  guildId: integer("guild_id"),
  args: text("args"),
  success: boolean("success").notNull().default(true),
  errorMessage: text("error_message"),
  executedAt: timestamp("executed_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertCommandSchema = createInsertSchema(commandsTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertCommand = z.infer<typeof insertCommandSchema>;
export type Command = typeof commandsTable.$inferSelect;

export const insertCommandUsageLogSchema = createInsertSchema(commandUsageLogsTable).omit({ id: true, executedAt: true });
export type InsertCommandUsageLog = z.infer<typeof insertCommandUsageLogSchema>;
export type CommandUsageLog = typeof commandUsageLogsTable.$inferSelect;
