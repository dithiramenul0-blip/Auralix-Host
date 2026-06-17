import { Router } from "express";
import { db } from "@workspace/db";
import { serversTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { insertServerSchema } from "@workspace/db";

const router = Router();

router.get("/servers", async (req, res) => {
  try {
    const { userId, status, nodeId } = req.query as Record<string, string>;
    const all = await db.select().from(serversTable).orderBy(serversTable.createdAt);
    const filtered = all.filter(s => {
      if (userId && s.userId !== parseInt(userId)) return false;
      if (status && s.status !== status) return false;
      if (nodeId && s.nodeId !== parseInt(nodeId)) return false;
      return true;
    });
    res.json(filtered);
  } catch (err) { req.log.error({ err }); res.status(500).json({ error: "Failed" }); }
});

router.post("/servers", async (req, res) => {
  try {
    const body = insertServerSchema.parse(req.body);
    const [srv] = await db.insert(serversTable).values(body).returning();
    res.status(201).json(srv);
  } catch (err) { req.log.error({ err }); res.status(400).json({ error: "Invalid request" }); }
});

router.get("/servers/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const [srv] = await db.select().from(serversTable).where(eq(serversTable.id, id));
    if (!srv) { res.status(404).json({ error: "Not found" }); return; }
    res.json(srv);
  } catch (err) { req.log.error({ err }); res.status(500).json({ error: "Failed" }); }
});

router.patch("/servers/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const body = insertServerSchema.partial().parse(req.body);
    const [srv] = await db.update(serversTable).set(body).where(eq(serversTable.id, id)).returning();
    if (!srv) { res.status(404).json({ error: "Not found" }); return; }
    res.json(srv);
  } catch (err) { req.log.error({ err }); res.status(400).json({ error: "Invalid request" }); }
});

router.delete("/servers/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    await db.delete(serversTable).where(eq(serversTable.id, id));
    res.status(204).send();
  } catch (err) { req.log.error({ err }); res.status(500).json({ error: "Failed" }); }
});

router.post("/servers/:id/action", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const { action } = req.body as { action: string };
    const [srv] = await db.select().from(serversTable).where(eq(serversTable.id, id));
    if (!srv) { res.status(404).json({ error: "Not found" }); return; }
    const statusMap: Record<string, string> = { start: "running", stop: "stopped", restart: "running", kill: "stopped" };
    const newStatus = statusMap[action] ?? srv.status;
    const [updated] = await db.update(serversTable).set({ status: newStatus }).where(eq(serversTable.id, id)).returning();
    res.json(updated);
  } catch (err) { req.log.error({ err }); res.status(400).json({ error: "Invalid action" }); }
});

router.get("/servers/:id/resources", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const [srv] = await db.select().from(serversTable).where(eq(serversTable.id, id));
    if (!srv) { res.status(404).json({ error: "Not found" }); return; }
    res.json({
      serverId: id,
      cpuPercent: Math.random() * srv.cpuPercent,
      ramUsedMb: Math.floor(Math.random() * srv.ramMb),
      ramLimitMb: srv.ramMb,
      diskUsedMb: Math.floor(Math.random() * srv.diskMb),
      diskLimitMb: srv.diskMb,
      networkRx: Math.floor(Math.random() * 1000),
      networkTx: Math.floor(Math.random() * 1000),
      uptime: Math.floor(Math.random() * 864000),
    });
  } catch (err) { req.log.error({ err }); res.status(500).json({ error: "Failed" }); }
});

export default router;
