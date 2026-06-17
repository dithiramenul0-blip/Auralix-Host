import { pgTable, text, serial, timestamp, boolean } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const guildsTable = pgTable("guilds", {
  id: serial("id").primaryKey(),
  discordId: text("discord_id").notNull().unique(),
  name: text("name").notNull(),
  iconUrl: text("icon_url"),
  prefix: text("prefix").notNull().default("!"),
  adminRoleId: text("admin_role_id"),
  staffRoleId: text("staff_role_id"),
  modRoleId: text("mod_role_id"),
  logChannelId: text("log_channel_id"),
  ticketChannelId: text("ticket_channel_id"),
  announcementChannelId: text("announcement_channel_id"),
  pterodactylUrl: text("pterodactyl_url"),
  pterodactylApiKey: text("pterodactyl_api_key"),
  maxServersPerUser: text("max_servers_per_user").notNull().default("1"),
  maxVpsPerUser: text("max_vps_per_user").notNull().default("1"),
  autoRoles: text("auto_roles"),
  welcomeChannelId: text("welcome_channel_id"),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const insertGuildSchema = createInsertSchema(guildsTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertGuild = z.infer<typeof insertGuildSchema>;
export type Guild = typeof guildsTable.$inferSelect;
