import { pgTable, text, serial, timestamp, boolean, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const serversTable = pgTable("servers", {
  id: serial("id").primaryKey(),
  panelId: text("panel_id"),
  name: text("name").notNull(),
  description: text("description"),
  status: text("status").notNull().default("installing"),
  userId: integer("user_id").notNull(),
  nodeId: integer("node_id"),
  eggId: integer("egg_id"),
  nestId: integer("nest_id"),
  allocationId: integer("allocation_id"),
  ramMb: integer("ram_mb").notNull().default(1024),
  cpuPercent: integer("cpu_percent").notNull().default(100),
  diskMb: integer("disk_mb").notNull().default(10240),
  bandwidthMb: integer("bandwidth_mb").notNull().default(102400),
  swapMb: integer("swap_mb").notNull().default(0),
  ioBandwidth: integer("io_bandwidth").notNull().default(500),
  backupLimit: integer("backup_limit").notNull().default(2),
  databaseLimit: integer("database_limit").notNull().default(1),
  allocationLimit: integer("allocation_limit").notNull().default(0),
  ipAddress: text("ip_address"),
  port: integer("port"),
  dockerImage: text("docker_image"),
  startupCommand: text("startup_command"),
  isSuspended: boolean("is_suspended").notNull().default(false),
  suspendReason: text("suspend_reason"),
  suspendedAt: timestamp("suspended_at", { withTimezone: true }),
  isInstalling: boolean("is_installing").notNull().default(true),
  environment: text("environment"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const insertServerSchema = createInsertSchema(serversTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertServer = z.infer<typeof insertServerSchema>;
export type Server = typeof serversTable.$inferSelect;
