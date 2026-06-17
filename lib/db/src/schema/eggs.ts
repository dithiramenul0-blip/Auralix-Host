import { pgTable, text, serial, timestamp, boolean, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const eggsTable = pgTable("eggs", {
  id: serial("id").primaryKey(),
  panelId: text("panel_id"),
  nestId: integer("nest_id").notNull(),
  name: text("name").notNull(),
  description: text("description"),
  dockerImage: text("docker_image"),
  startupCommand: text("startup_command"),
  configFiles: text("config_files"),
  configLogs: text("config_logs"),
  configStop: text("config_stop"),
  configStartupDetected: text("config_startup_detected"),
  scriptInstall: text("script_install"),
  scriptContainer: text("script_container"),
  scriptEntry: text("script_entry"),
  isActive: boolean("is_active").notNull().default(true),
  features: text("features"),
  tags: text("tags"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const insertEggSchema = createInsertSchema(eggsTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertEgg = z.infer<typeof insertEggSchema>;
export type Egg = typeof eggsTable.$inferSelect;
