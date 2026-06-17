import { pgTable, text, serial, timestamp, boolean, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const networksTable = pgTable("networks", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  type: text("type").notNull().default("bridge"),
  cidr: text("cidr"),
  gateway: text("gateway"),
  dns1: text("dns1"),
  dns2: text("dns2"),
  vlanId: integer("vlan_id"),
  nodeId: integer("node_id"),
  isActive: boolean("is_active").notNull().default(true),
  description: text("description"),
  ipv6Cidr: text("ipv6_cidr"),
  ipv6Gateway: text("ipv6_gateway"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const firewallRulesTable = pgTable("firewall_rules", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  direction: text("direction").notNull().default("inbound"),
  protocol: text("protocol").notNull().default("tcp"),
  port: text("port"),
  sourceIp: text("source_ip"),
  destIp: text("dest_ip"),
  action: text("action").notNull().default("allow"),
  priority: integer("priority").notNull().default(100),
  isActive: boolean("is_active").notNull().default(true),
  vpsId: integer("vps_id"),
  serverId: integer("server_id"),
  nodeId: integer("node_id"),
  networkId: integer("network_id"),
  description: text("description"),
  comment: text("comment"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const insertNetworkSchema = createInsertSchema(networksTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertNetwork = z.infer<typeof insertNetworkSchema>;
export type Network = typeof networksTable.$inferSelect;

export const insertFirewallRuleSchema = createInsertSchema(firewallRulesTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertFirewallRule = z.infer<typeof insertFirewallRuleSchema>;
export type FirewallRule = typeof firewallRulesTable.$inferSelect;
