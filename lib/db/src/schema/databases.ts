import { pgTable, text, serial, timestamp, boolean, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const serverDatabasesTable = pgTable("server_databases", {
  id: serial("id").primaryKey(),
  panelId: text("panel_id"),
  serverId: integer("server_id").notNull(),
  name: text("name").notNull(),
  host: text("host"),
  port: integer("port").notNull().default(3306),
  username: text("username"),
  password: text("password"),
  remote: text("remote"),
  maxConnections: integer("max_connections"),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const insertServerDatabaseSchema = createInsertSchema(serverDatabasesTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertServerDatabase = z.infer<typeof insertServerDatabaseSchema>;
export type ServerDatabase = typeof serverDatabasesTable.$inferSelect;
