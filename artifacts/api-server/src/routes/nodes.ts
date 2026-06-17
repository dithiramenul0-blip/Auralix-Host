import { Router } from "express";
import { db } from "@workspace/db";
import { nodesTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { insertNodeSchema } from "@workspace/db";

const router = Router();

router.get("/nodes", async (_req, res) => {
  try {
    const nodes = await db.select().from(nodesTable).orderBy(nodesTable.name);
    res.json(nodes);
  } catch (err) { res.status(500).json({ error: "Failed" }); }
});

router.post("/nodes", async (req, res) => {
  try {
    const body = insertNodeSchema.parse(req.body);
    const [node] = await db.insert(nodesTable).values(body).returning();
    res.status(201).json(node);
  } catch (err) { req.log.error({ err }); res.status(400).json({ error: "Invalid request" }); }
});

router.get("/nodes/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const [node] = await db.select().from(nodesTable).where(eq(nodesTable.id, id));
    if (!node) { res.status(404).json({ error: "Not found" }); return; }
    res.json(node);
  } catch (err) { req.log.error({ err }); res.status(500).json({ error: "Failed" }); }
});

router.patch("/nodes/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const body = insertNodeSchema.partial().parse(req.body);
    const [node] = await db.update(nodesTable).set(body).where(eq(nodesTable.id, id)).returning();
    if (!node) { res.status(404).json({ error: "Not found" }); return; }
    res.json(node);
  } catch (err) { req.log.error({ err }); res.status(400).json({ error: "Invalid request" }); }
});

router.delete("/nodes/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    await db.delete(nodesTable).where(eq(nodesTable.id, id));
    res.status(204).send();
  } catch (err) { req.log.error({ err }); res.status(500).json({ error: "Failed" }); }
});

router.get("/nodes/:id/stats", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const [node] = await db.select().from(nodesTable).where(eq(nodesTable.id, id));
    if (!node) { res.status(404).json({ error: "Not found" }); return; }
    res.json({
      nodeId: id,
      cpuPercent: Math.random() * 80,
      ramUsedMb: node.usedRamMb,
      ramTotalMb: node.totalRamMb,
      diskUsedMb: node.usedDiskMb,
      diskTotalMb: node.totalDiskMb,
      networkRx: Math.floor(Math.random() * 10000),
      networkTx: Math.floor(Math.random() * 10000),
      serverCount: node.serverCount,
      uptime: Math.floor(Math.random() * 8640000),
    });
  } catch (err) { req.log.error({ err }); res.status(500).json({ error: "Failed" }); }
});

export default router;
