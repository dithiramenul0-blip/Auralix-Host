import { pgTable, text, serial, timestamp, boolean, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const nodesTable = pgTable("nodes", {
  id: serial("id").primaryKey(),
  panelId: text("panel_id"),
  name: text("name").notNull(),
  location: text("location"),
  country: text("country"),
  fqdn: text("fqdn"),
  ipAddress: text("ip_address"),
  scheme: text("scheme").notNull().default("https"),
  status: text("status").notNull().default("online"),
  isPublic: boolean("is_public").notNull().default(false),
  totalRamMb: integer("total_ram_mb").notNull().default(8192),
  usedRamMb: integer("used_ram_mb").notNull().default(0),
  totalDiskMb: integer("total_disk_mb").notNull().default(102400),
  usedDiskMb: integer("used_disk_mb").notNull().default(0),
  totalCpuCores: integer("total_cpu_cores").notNull().default(4),
  daemonPort: integer("daemon_port").notNull().default(8080),
  daemonSftp: integer("daemon_sftp").notNull().default(2022),
  serverCount: integer("server_count").notNull().default(0),
  maxServers: integer("max_servers").notNull().default(50),
  overallocationRam: integer("overallocation_ram").notNull().default(0),
  overallocationDisk: integer("overallocation_disk").notNull().default(0),
  wings_token: text("wings_token"),
  notes: text("notes"),
  maintenanceMode: boolean("maintenance_mode").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const insertNodeSchema = createInsertSchema(nodesTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertNode = z.infer<typeof insertNodeSchema>;
export type Node = typeof nodesTable.$inferSelect;
