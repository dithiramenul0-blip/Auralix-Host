import { Router } from "express";
import { db } from "@workspace/db";
import { allocationsTable, eggsTable, nestsTable, serverDatabasesTable, auditLogsTable, commandsTable, commandUsageLogsTable } from "@workspace/db";
import { eq, desc } from "drizzle-orm";
import { insertAllocationSchema, insertEggSchema, insertNestSchema, insertServerDatabaseSchema } from "@workspace/db";

const router = Router();

// ── Allocations ──────────────────────────────────────────────────────────
router.get("/allocations", async (req, res) => {
  try {
    const { nodeId, isAssigned } = req.query as Record<string, string>;
    const all = await db.select().from(allocationsTable).orderBy(allocationsTable.nodeId);
    const filtered = all.filter(a => {
      if (nodeId && a.nodeId !== parseInt(nodeId)) return false;
      if (isAssigned !== undefined && String(a.isAssigned) !== isAssigned) return false;
      return true;
    });
    res.json(filtered);
  } catch (err) { req.log.error({ err }); res.status(500).json({ error: "Failed" }); }
});

router.post("/allocations", async (req, res) => {
  try {
    const body = insertAllocationSchema.parse(req.body);
    const [alloc] = await db.insert(allocationsTable).values(body).returning();
    res.status(201).json(alloc);
  } catch (err) { req.log.error({ err }); res.status(400).json({ error: "Invalid request" }); }
});

router.get("/allocations/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const [alloc] = await db.select().from(allocationsTable).where(eq(allocationsTable.id, id));
    if (!alloc) { res.status(404).json({ error: "Not found" }); return; }
    res.json(alloc);
  } catch (err) { req.log.error({ err }); res.status(500).json({ error: "Failed" }); }
});

router.delete("/allocations/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    await db.delete(allocationsTable).where(eq(allocationsTable.id, id));
    res.status(204).send();
  } catch (err) { req.log.error({ err }); res.status(500).json({ error: "Failed" }); }
});

// ── Eggs ─────────────────────────────────────────────────────────────────
router.get("/eggs", async (req, res) => {
  try {
    const { nestId } = req.query as Record<string, string>;
    const all = await db.select().from(eggsTable).orderBy(eggsTable.nestId);
    const filtered = nestId ? all.filter(e => e.nestId === parseInt(nestId)) : all;
    res.json(filtered);
  } catch (err) { req.log.error({ err }); res.status(500).json({ error: "Failed" }); }
});

router.post("/eggs", async (req, res) => {
  try {
    const body = insertEggSchema.parse(req.body);
    const [egg] = await db.insert(eggsTable).values(body).returning();
    res.status(201).json(egg);
  } catch (err) { req.log.error({ err }); res.status(400).json({ error: "Invalid request" }); }
});

router.get("/eggs/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const [egg] = await db.select().from(eggsTable).where(eq(eggsTable.id, id));
    if (!egg) { res.status(404).json({ error: "Not found" }); return; }
    res.json(egg);
  } catch (err) { req.log.error({ err }); res.status(500).json({ error: "Failed" }); }
});

router.patch("/eggs/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const body = insertEggSchema.partial().parse(req.body);
    const [egg] = await db.update(eggsTable).set(body).where(eq(eggsTable.id, id)).returning();
    if (!egg) { res.status(404).json({ error: "Not found" }); return; }
    res.json(egg);
  } catch (err) { req.log.error({ err }); res.status(400).json({ error: "Invalid request" }); }
});

router.delete("/eggs/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    await db.delete(eggsTable).where(eq(eggsTable.id, id));
    res.status(204).send();
  } catch (err) { req.log.error({ err }); res.status(500).json({ error: "Failed" }); }
});

// ── Nests ────────────────────────────────────────────────────────────────
router.get("/nests", async (_req, res) => {
  try {
    const nests = await db.select().from(nestsTable);
    res.json(nests);
  } catch (err) { res.status(500).json({ error: "Failed" }); }
});

router.post("/nests", async (req, res) => {
  try {
    const body = insertNestSchema.parse(req.body);
    const [nest] = await db.insert(nestsTable).values(body).returning();
    res.status(201).json(nest);
  } catch (err) { req.log.error({ err }); res.status(400).json({ error: "Invalid request" }); }
});

router.get("/nests/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const [nest] = await db.select().from(nestsTable).where(eq(nestsTable.id, id));
    if (!nest) { res.status(404).json({ error: "Not found" }); return; }
    res.json(nest);
  } catch (err) { req.log.error({ err }); res.status(500).json({ error: "Failed" }); }
});

router.patch("/nests/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const body = insertNestSchema.partial().parse(req.body);
    const [nest] = await db.update(nestsTable).set(body).where(eq(nestsTable.id, id)).returning();
    if (!nest) { res.status(404).json({ error: "Not found" }); return; }
    res.json(nest);
  } catch (err) { req.log.error({ err }); res.status(400).json({ error: "Invalid request" }); }
});

router.delete("/nests/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    await db.delete(nestsTable).where(eq(nestsTable.id, id));
    res.status(204).send();
  } catch (err) { req.log.error({ err }); res.status(500).json({ error: "Failed" }); }
});

// ── Server Databases ─────────────────────────────────────────────────────
router.get("/databases", async (req, res) => {
  try {
    const { serverId } = req.query as Record<string, string>;
    const all = await db.select().from(serverDatabasesTable);
    const filtered = serverId ? all.filter(d => d.serverId === parseInt(serverId)) : all;
    res.json(filtered);
  } catch (err) { req.log.error({ err }); res.status(500).json({ error: "Failed" }); }
});

router.post("/databases", async (req, res) => {
  try {
    const body = insertServerDatabaseSchema.parse(req.body);
    const [db_record] = await db.insert(serverDatabasesTable).values(body).returning();
    res.status(201).json(db_record);
  } catch (err) { req.log.error({ err }); res.status(400).json({ error: "Invalid request" }); }
});

router.get("/databases/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const [record] = await db.select().from(serverDatabasesTable).where(eq(serverDatabasesTable.id, id));
    if (!record) { res.status(404).json({ error: "Not found" }); return; }
    res.json(record);
  } catch (err) { req.log.error({ err }); res.status(500).json({ error: "Failed" }); }
});

router.delete("/databases/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    await db.delete(serverDatabasesTable).where(eq(serverDatabasesTable.id, id));
    res.status(204).send();
  } catch (err) { req.log.error({ err }); res.status(500).json({ error: "Failed" }); }
});

// ── Audit Logs ───────────────────────────────────────────────────────────
router.get("/audit", async (req, res) => {
  try {
    const logs = await db.select().from(auditLogsTable).orderBy(desc(auditLogsTable.createdAt));
    res.json(logs);
  } catch (err) { req.log.error({ err }); res.status(500).json({ error: "Failed" }); }
});

// ── Commands ─────────────────────────────────────────────────────────────
router.get("/commands", async (_req, res) => {
  try {
    const cmds = await db.select().from(commandsTable).orderBy(commandsTable.name);
    res.json(cmds);
  } catch (err) { res.status(500).json({ error: "Failed" }); }
});

router.get("/commands/usage", async (_req, res) => {
  try {
    const logs = await db.select().from(commandUsageLogsTable).orderBy(desc(commandUsageLogsTable.executedAt));
    res.json(logs.slice(0, 500));
  } catch (err) { res.status(500).json({ error: "Failed" }); }
});

export default router;
