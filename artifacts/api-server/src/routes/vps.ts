import { Router } from "express";
import { db } from "@workspace/db";
import { vpsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { insertVpsSchema } from "@workspace/db";

const router = Router();

router.get("/vps", async (req, res) => {
  try {
    const { userId, status, nodeId } = req.query as Record<string, string>;
    const all = await db.select().from(vpsTable).orderBy(vpsTable.createdAt);
    const filtered = all.filter(v => {
      if (userId && v.userId !== parseInt(userId)) return false;
      if (status && v.status !== status) return false;
      if (nodeId && v.nodeId !== parseInt(nodeId)) return false;
      return true;
    });
    res.json(filtered);
  } catch (err) { req.log.error({ err }); res.status(500).json({ error: "Failed" }); }
});

router.post("/vps", async (req, res) => {
  try {
    const body = insertVpsSchema.parse(req.body);
    const [vps] = await db.insert(vpsTable).values(body).returning();
    res.status(201).json(vps);
  } catch (err) { req.log.error({ err }); res.status(400).json({ error: "Invalid request" }); }
});

router.get("/vps/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const [vps] = await db.select().from(vpsTable).where(eq(vpsTable.id, id));
    if (!vps) { res.status(404).json({ error: "Not found" }); return; }
    res.json(vps);
  } catch (err) { req.log.error({ err }); res.status(500).json({ error: "Failed" }); }
});

router.patch("/vps/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const body = insertVpsSchema.partial().parse(req.body);
    const [vps] = await db.update(vpsTable).set(body).where(eq(vpsTable.id, id)).returning();
    if (!vps) { res.status(404).json({ error: "Not found" }); return; }
    res.json(vps);
  } catch (err) { req.log.error({ err }); res.status(400).json({ error: "Invalid request" }); }
});

router.delete("/vps/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    await db.delete(vpsTable).where(eq(vpsTable.id, id));
    res.status(204).send();
  } catch (err) { req.log.error({ err }); res.status(500).json({ error: "Failed" }); }
});

router.get("/vps/:id/status", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const [vps] = await db.select({ id: vpsTable.id, name: vpsTable.name, status: vpsTable.status, ipAddress: vpsTable.ipAddress }).from(vpsTable).where(eq(vpsTable.id, id));
    if (!vps) { res.status(404).json({ error: "Not found" }); return; }
    res.json({ ...vps, cpuPercent: Math.random() * 80, ramUsedMb: Math.floor(Math.random() * 512), uptime: Math.floor(Math.random() * 864000) });
  } catch (err) { req.log.error({ err }); res.status(500).json({ error: "Failed" }); }
});

router.post("/vps/:id/action", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const { action } = req.body as { action: string };
    const [vps] = await db.select().from(vpsTable).where(eq(vpsTable.id, id));
    if (!vps) { res.status(404).json({ error: "Not found" }); return; }
    const statusMap: Record<string, string> = { start: "running", stop: "stopped", restart: "running", kill: "stopped", suspend: "suspended", unsuspend: "stopped" };
    const newStatus = statusMap[action] ?? vps.status;
    const [updated] = await db.update(vpsTable).set({ status: newStatus }).where(eq(vpsTable.id, id)).returning();
    res.json(updated);
  } catch (err) { req.log.error({ err }); res.status(400).json({ error: "Invalid action" }); }
});

export default router;
