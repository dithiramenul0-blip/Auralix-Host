import { pgTable, text, serial, timestamp, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const vpsTable = pgTable("vps", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  type: text("type").notNull().default("lxc"),
  status: text("status").notNull().default("stopped"),
  userId: integer("user_id").notNull(),
  nodeId: integer("node_id"),
  ipAddress: text("ip_address"),
  ipv6Address: text("ipv6_address"),
  port: integer("port"),
  sshPort: integer("ssh_port"),
  ramMb: integer("ram_mb").notNull().default(512),
  cpuCores: integer("cpu_cores").notNull().default(1),
  diskMb: integer("disk_mb").notNull().default(10240),
  bandwidthMb: integer("bandwidth_mb").notNull().default(102400),
  swapMb: integer("swap_mb").notNull().default(0),
  osTemplate: text("os_template"),
  containerId: text("container_id"),
  vmId: text("vm_id"),
  hostname: text("hostname"),
  password: text("password"),
  sshKey: text("ssh_key"),
  notes: text("notes"),
  autoStart: text("auto_start").notNull().default("false"),
  isPurged: text("is_purged").notNull().default("false"),
  purgedAt: timestamp("purged_at", { withTimezone: true }),
  suspendedAt: timestamp("suspended_at", { withTimezone: true }),
  suspendReason: text("suspend_reason"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const insertVpsSchema = createInsertSchema(vpsTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertVps = z.infer<typeof insertVpsSchema>;
export type Vps = typeof vpsTable.$inferSelect;
