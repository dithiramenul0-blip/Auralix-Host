import { Router } from "express";
import { db } from "@workspace/db";
import { backupsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { insertBackupSchema } from "@workspace/db";

const router = Router();

router.get("/backups", async (req, res) => {
  try {
    const { serverId, vpsId, status } = req.query as Record<string, string>;
    const all = await db.select().from(backupsTable).orderBy(backupsTable.createdAt);
    const filtered = all.filter(b => {
      if (serverId && b.serverId !== parseInt(serverId)) return false;
      if (vpsId && b.vpsId !== parseInt(vpsId)) return false;
      if (status && b.status !== status) return false;
      return true;
    });
    res.json(filtered);
  } catch (err) { req.log.error({ err }); res.status(500).json({ error: "Failed" }); }
});

router.post("/backups", async (req, res) => {
  try {
    const body = insertBackupSchema.parse(req.body);
    const [backup] = await db.insert(backupsTable).values(body).returning();
    res.status(201).json(backup);
  } catch (err) { req.log.error({ err }); res.status(400).json({ error: "Invalid request" }); }
});

router.get("/backups/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const [backup] = await db.select().from(backupsTable).where(eq(backupsTable.id, id));
    if (!backup) { res.status(404).json({ error: "Not found" }); return; }
    res.json(backup);
  } catch (err) { req.log.error({ err }); res.status(500).json({ error: "Failed" }); }
});

router.delete("/backups/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    await db.delete(backupsTable).where(eq(backupsTable.id, id));
    res.status(204).send();
  } catch (err) { req.log.error({ err }); res.status(500).json({ error: "Failed" }); }
});

router.post("/backups/:id/restore", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const [backup] = await db.select().from(backupsTable).where(eq(backupsTable.id, id));
    if (!backup) { res.status(404).json({ error: "Not found" }); return; }
    if (backup.status !== "completed") { res.status(400).json({ error: "Backup not completed" }); return; }
    res.json({ success: true, message: `Restore queued for backup ${backup.name}`, backupId: id });
  } catch (err) { req.log.error({ err }); res.status(500).json({ error: "Failed" }); }
});

export default router;
