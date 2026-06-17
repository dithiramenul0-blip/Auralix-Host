import { Router } from "express";
import { db } from "@workspace/db";
import { billingTable, subscriptionsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { insertBillingSchema, insertSubscriptionSchema } from "@workspace/db";

const router = Router();

router.get("/billing", async (req, res) => {
  try {
    const { userId, status } = req.query as Record<string, string>;
    const all = await db.select().from(billingTable).orderBy(billingTable.createdAt);
    const filtered = all.filter(b => {
      if (userId && b.userId !== parseInt(userId)) return false;
      if (status && b.status !== status) return false;
      return true;
    });
    res.json(filtered);
  } catch (err) { req.log.error({ err }); res.status(500).json({ error: "Failed" }); }
});

router.post("/billing", async (req, res) => {
  try {
    const body = insertBillingSchema.parse(req.body);
    const [record] = await db.insert(billingTable).values(body).returning();
    res.status(201).json(record);
  } catch (err) { req.log.error({ err }); res.status(400).json({ error: "Invalid request" }); }
});

router.get("/billing/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const [record] = await db.select().from(billingTable).where(eq(billingTable.id, id));
    if (!record) { res.status(404).json({ error: "Not found" }); return; }
    res.json(record);
  } catch (err) { req.log.error({ err }); res.status(500).json({ error: "Failed" }); }
});

router.patch("/billing/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const body = insertBillingSchema.partial().parse(req.body);
    const [record] = await db.update(billingTable).set(body).where(eq(billingTable.id, id)).returning();
    if (!record) { res.status(404).json({ error: "Not found" }); return; }
    res.json(record);
  } catch (err) { req.log.error({ err }); res.status(400).json({ error: "Invalid request" }); }
});

router.get("/subscriptions", async (req, res) => {
  try {
    const { userId, status } = req.query as Record<string, string>;
    const all = await db.select().from(subscriptionsTable);
    const filtered = all.filter(s => {
      if (userId && s.userId !== parseInt(userId)) return false;
      if (status && s.status !== status) return false;
      return true;
    });
    res.json(filtered);
  } catch (err) { req.log.error({ err }); res.status(500).json({ error: "Failed" }); }
});

router.post("/subscriptions", async (req, res) => {
  try {
    const body = insertSubscriptionSchema.parse(req.body);
    const [sub] = await db.insert(subscriptionsTable).values(body).returning();
    res.status(201).json(sub);
  } catch (err) { req.log.error({ err }); res.status(400).json({ error: "Invalid request" }); }
});

router.get("/subscriptions/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const [sub] = await db.select().from(subscriptionsTable).where(eq(subscriptionsTable.id, id));
    if (!sub) { res.status(404).json({ error: "Not found" }); return; }
    res.json(sub);
  } catch (err) { req.log.error({ err }); res.status(500).json({ error: "Failed" }); }
});

router.patch("/subscriptions/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const body = insertSubscriptionSchema.partial().parse(req.body);
    const [sub] = await db.update(subscriptionsTable).set(body).where(eq(subscriptionsTable.id, id)).returning();
    if (!sub) { res.status(404).json({ error: "Not found" }); return; }
    res.json(sub);
  } catch (err) { req.log.error({ err }); res.status(400).json({ error: "Invalid request" }); }
});

router.delete("/subscriptions/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    await db.delete(subscriptionsTable).where(eq(subscriptionsTable.id, id));
    res.status(204).send();
  } catch (err) { req.log.error({ err }); res.status(500).json({ error: "Failed" }); }
});

export default router;
