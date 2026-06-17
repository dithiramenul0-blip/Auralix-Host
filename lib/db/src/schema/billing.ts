import { pgTable, text, serial, timestamp, integer, numeric } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const billingTable = pgTable("billing", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
  currency: text("currency").notNull().default("USD"),
  description: text("description").notNull(),
  status: text("status").notNull().default("pending"),
  type: text("type").notNull().default("invoice"),
  invoiceId: text("invoice_id"),
  referenceId: text("reference_id"),
  notes: text("notes"),
  paidAt: timestamp("paid_at", { withTimezone: true }),
  dueAt: timestamp("due_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const subscriptionsTable = pgTable("subscriptions", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  planName: text("plan_name").notNull(),
  planId: text("plan_id").notNull(),
  status: text("status").notNull().default("active"),
  ramMb: integer("ram_mb").notNull().default(1024),
  cpuPercent: integer("cpu_percent").notNull().default(100),
  diskMb: integer("disk_mb").notNull().default(10240),
  serverLimit: integer("server_limit").notNull().default(1),
  backupLimit: integer("backup_limit").notNull().default(2),
  databaseLimit: integer("database_limit").notNull().default(1),
  price: numeric("price", { precision: 10, scale: 2 }).notNull().default("0"),
  currency: text("currency").notNull().default("USD"),
  renewsAt: timestamp("renews_at", { withTimezone: true }),
  cancelledAt: timestamp("cancelled_at", { withTimezone: true }),
  trialEndsAt: timestamp("trial_ends_at", { withTimezone: true }),
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const insertBillingSchema = createInsertSchema(billingTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertBilling = z.infer<typeof insertBillingSchema>;
export type Billing = typeof billingTable.$inferSelect;

export const insertSubscriptionSchema = createInsertSchema(subscriptionsTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertSubscription = z.infer<typeof insertSubscriptionSchema>;
export type Subscription = typeof subscriptionsTable.$inferSelect;
