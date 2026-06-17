import { pgTable, text, serial, timestamp, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const nestsTable = pgTable("nests", {
  id: serial("id").primaryKey(),
  panelId: text("panel_id"),
  name: text("name").notNull(),
  description: text("description"),
  eggCount: integer("egg_count").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const insertNestSchema = createInsertSchema(nestsTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertNest = z.infer<typeof insertNestSchema>;
export type Nest = typeof nestsTable.$inferSelect;
