import { Router } from "express";
import { db } from "@workspace/db";
import { usersTable, serversTable, vpsTable, subscriptionsTable } from "@workspace/db";
import { eq, and, count } from "drizzle-orm";
import { insertUserSchema } from "@workspace/db";

const router = Router();

router.get("/users", async (req, res) => {
  try {
    const { role, banned } = req.query as Record<string, string>;
    let query = db.select().from(usersTable);
    const users = await query.orderBy(usersTable.createdAt);
    const filtered = users.filter(u => {
      if (role && u.role !== role) return false;
      if (banned !== undefined && String(u.isBanned) !== banned) return false;
      return true;
    });
    res.json(filtered);
  } catch (err) { req.log.error({ err }); res.status(500).json({ error: "Failed" }); }
});

router.post("/users", async (req, res) => {
  try {
    const body = insertUserSchema.parse(req.body);
    const [user] = await db.insert(usersTable).values(body).returning();
    res.status(201).json(user);
  } catch (err) { req.log.error({ err }); res.status(400).json({ error: "Invalid request" }); }
});

router.get("/users/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const [user] = await db.select().from(usersTable).where(eq(usersTable.id, id));
    if (!user) { res.status(404).json({ error: "Not found" }); return; }
    res.json(user);
  } catch (err) { req.log.error({ err }); res.status(500).json({ error: "Failed" }); }
});

router.patch("/users/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const body = insertUserSchema.partial().parse(req.body);
    const [user] = await db.update(usersTable).set(body).where(eq(usersTable.id, id)).returning();
    if (!user) { res.status(404).json({ error: "Not found" }); return; }
    res.json(user);
  } catch (err) { req.log.error({ err }); res.status(400).json({ error: "Invalid request" }); }
});

router.delete("/users/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    await db.delete(usersTable).where(eq(usersTable.id, id));
    res.status(204).send();
  } catch (err) { req.log.error({ err }); res.status(500).json({ error: "Failed" }); }
});

router.get("/users/:id/resources", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const [user] = await db.select().from(usersTable).where(eq(usersTable.id, id));
    if (!user) { res.status(404).json({ error: "Not found" }); return; }
    const [srvCount] = await db.select({ count: count() }).from(serversTable).where(eq(serversTable.userId, id));
    const [vpsCount] = await db.select({ count: count() }).from(vpsTable).where(eq(vpsTable.userId, id));
    const [activeSub] = await db.select().from(subscriptionsTable).where(and(eq(subscriptionsTable.userId, id), eq(subscriptionsTable.status, "active")));
    res.json({
      userId: id,
      serverCount: srvCount?.count ?? 0,
      vpsCount: vpsCount?.count ?? 0,
      credits: user.credits,
      activePlan: activeSub?.planName ?? null,
      ramLimit: activeSub?.ramMb ?? 1024,
      cpuLimit: activeSub?.cpuPercent ?? 100,
      diskLimit: activeSub?.diskMb ?? 10240,
      serverLimit: activeSub?.serverLimit ?? 1,
    });
  } catch (err) { req.log.error({ err }); res.status(500).json({ error: "Failed" }); }
});

export default router;
