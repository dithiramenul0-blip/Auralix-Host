import { pgTable, text, serial, timestamp, boolean, integer, numeric } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const monitoringMetricsTable = pgTable("monitoring_metrics", {
  id: serial("id").primaryKey(),
  resourceId: integer("resource_id").notNull(),
  resourceType: text("resource_type").notNull(),
  metric: text("metric").notNull(),
  value: numeric("value", { precision: 12, scale: 4 }).notNull(),
  unit: text("unit").notNull().default(""),
  recordedAt: timestamp("recorded_at", { withTimezone: true }).notNull().defaultNow(),
});

export const alertsTable = pgTable("alerts", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  message: text("message").notNull(),
  severity: text("severity").notNull().default("warning"),
  resourceType: text("resource_type").notNull(),
  resourceId: integer("resource_id"),
  isResolved: boolean("is_resolved").notNull().default(false),
  resolvedAt: timestamp("resolved_at", { withTimezone: true }),
  resolvedById: text("resolved_by_id"),
  notifiedVia: text("notified_via"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const insertMonitoringMetricSchema = createInsertSchema(monitoringMetricsTable).omit({ id: true, recordedAt: true });
export type InsertMonitoringMetric = z.infer<typeof insertMonitoringMetricSchema>;
export type MonitoringMetric = typeof monitoringMetricsTable.$inferSelect;

export const insertAlertSchema = createInsertSchema(alertsTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertAlert = z.infer<typeof insertAlertSchema>;
export type Alert = typeof alertsTable.$inferSelect;
