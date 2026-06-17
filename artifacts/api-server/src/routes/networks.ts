import { Router } from "express";
import { db } from "@workspace/db";
import { networksTable, firewallRulesTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { insertNetworkSchema, insertFirewallRuleSchema } from "@workspace/db";

const router = Router();

router.get("/networks", async (_req, res) => {
  try {
    const networks = await db.select().from(networksTable).orderBy(networksTable.name);
    res.json(networks);
  } catch (err) { res.status(500).json({ error: "Failed" }); }
});

router.post("/networks", async (req, res) => {
  try {
    const body = insertNetworkSchema.parse(req.body);
    const [network] = await db.insert(networksTable).values(body).returning();
    res.status(201).json(network);
  } catch (err) { req.log.error({ err }); res.status(400).json({ error: "Invalid request" }); }
});

router.get("/networks/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const [network] = await db.select().from(networksTable).where(eq(networksTable.id, id));
    if (!network) { res.status(404).json({ error: "Not found" }); return; }
    res.json(network);
  } catch (err) { req.log.error({ err }); res.status(500).json({ error: "Failed" }); }
});

router.patch("/networks/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const body = insertNetworkSchema.partial().parse(req.body);
    const [network] = await db.update(networksTable).set(body).where(eq(networksTable.id, id)).returning();
    if (!network) { res.status(404).json({ error: "Not found" }); return; }
    res.json(network);
  } catch (err) { req.log.error({ err }); res.status(400).json({ error: "Invalid request" }); }
});

router.delete("/networks/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    await db.delete(networksTable).where(eq(networksTable.id, id));
    res.status(204).send();
  } catch (err) { req.log.error({ err }); res.status(500).json({ error: "Failed" }); }
});

// ── Firewalls ──────────────────────────────────────────────────────────────
router.get("/firewalls", async (_req, res) => {
  try {
    const rules = await db.select().from(firewallRulesTable).orderBy(firewallRulesTable.priority);
    res.json(rules);
  } catch (err) { res.status(500).json({ error: "Failed" }); }
});

router.post("/firewalls", async (req, res) => {
  try {
    const body = insertFirewallRuleSchema.parse(req.body);
    const [rule] = await db.insert(firewallRulesTable).values(body).returning();
    res.status(201).json(rule);
  } catch (err) { req.log.error({ err }); res.status(400).json({ error: "Invalid request" }); }
});

router.get("/firewalls/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const [rule] = await db.select().from(firewallRulesTable).where(eq(firewallRulesTable.id, id));
    if (!rule) { res.status(404).json({ error: "Not found" }); return; }
    res.json(rule);
  } catch (err) { req.log.error({ err }); res.status(500).json({ error: "Failed" }); }
});

router.patch("/firewalls/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const body = insertFirewallRuleSchema.partial().parse(req.body);
    const [rule] = await db.update(firewallRulesTable).set(body).where(eq(firewallRulesTable.id, id)).returning();
    if (!rule) { res.status(404).json({ error: "Not found" }); return; }
    res.json(rule);
  } catch (err) { req.log.error({ err }); res.status(400).json({ error: "Invalid request" }); }
});

router.delete("/firewalls/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    await db.delete(firewallRulesTable).where(eq(firewallRulesTable.id, id));
    res.status(204).send();
  } catch (err) { req.log.error({ err }); res.status(500).json({ error: "Failed" }); }
});

export default router;
