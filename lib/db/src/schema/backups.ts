import { pgTable, text, serial, timestamp, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const backupsTable = pgTable("backups", {
  id: serial("id").primaryKey(),
  panelId: text("panel_id"),
  name: text("name").notNull(),
  type: text("type").notNull().default("server"),
  status: text("status").notNull().default("pending"),
  serverId: integer("server_id"),
  vpsId: integer("vps_id"),
  nodeId: integer("node_id"),
  sizeMb: integer("size_mb"),
  checksum: text("checksum"),
  storagePath: text("storage_path"),
  storageProvider: text("storage_provider"),
  notes: text("notes"),
  isLocked: text("is_locked").notNull().default("false"),
  completedAt: timestamp("completed_at", { withTimezone: true }),
  expiresAt: timestamp("expires_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const snapshotsTable = pgTable("snapshots", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  description: text("description"),
  status: text("status").notNull().default("pending"),
  vpsId: integer("vps_id"),
  serverId: integer("server_id"),
  sizeMb: integer("size_mb"),
  snapshotId: text("snapshot_id"),
  completedAt: timestamp("completed_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const insertBackupSchema = createInsertSchema(backupsTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertBackup = z.infer<typeof insertBackupSchema>;
export type Backup = typeof backupsTable.$inferSelect;
