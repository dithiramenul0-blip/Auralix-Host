import { Router } from "express";
import { db } from "@workspace/db";
import { ticketsTable } from "@workspace/db";
import { eq, count } from "drizzle-orm";
import { insertTicketSchema } from "@workspace/db";

const router = Router();

router.get("/tickets", async (req, res) => {
  try {
    const { status, priority, userId } = req.query as Record<string, string>;
    const all = await db.select().from(ticketsTable).orderBy(ticketsTable.createdAt);
    const filtered = all.filter(t => {
      if (status && t.status !== status) return false;
      if (priority && t.priority !== priority) return false;
      if (userId && t.userId !== parseInt(userId)) return false;
      return true;
    });
    res.json(filtered);
  } catch (err) { req.log.error({ err }); res.status(500).json({ error: "Failed" }); }
});

router.post("/tickets", async (req, res) => {
  try {
    const body = insertTicketSchema.parse(req.body);
    const [ticket] = await db.insert(ticketsTable).values(body).returning();
    res.status(201).json(ticket);
  } catch (err) { req.log.error({ err }); res.status(400).json({ error: "Invalid request" }); }
});

router.get("/tickets/stats", async (req, res) => {
  try {
    const [total] = await db.select({ count: count() }).from(ticketsTable);
    const [open] = await db.select({ count: count() }).from(ticketsTable).where(eq(ticketsTable.status, "open"));
    const [inProgress] = await db.select({ count: count() }).from(ticketsTable).where(eq(ticketsTable.status, "in_progress"));
    const [closed] = await db.select({ count: count() }).from(ticketsTable).where(eq(ticketsTable.status, "closed"));
    const [urgent] = await db.select({ count: count() }).from(ticketsTable).where(eq(ticketsTable.priority, "urgent"));
    res.json({ total: total?.count ?? 0, open: open?.count ?? 0, inProgress: inProgress?.count ?? 0, closed: closed?.count ?? 0, urgent: urgent?.count ?? 0 });
  } catch (err) { req.log.error({ err }); res.status(500).json({ error: "Failed" }); }
});

router.get("/tickets/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const [ticket] = await db.select().from(ticketsTable).where(eq(ticketsTable.id, id));
    if (!ticket) { res.status(404).json({ error: "Not found" }); return; }
    res.json(ticket);
  } catch (err) { req.log.error({ err }); res.status(500).json({ error: "Failed" }); }
});

router.patch("/tickets/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const body = insertTicketSchema.partial().parse(req.body);
    const [ticket] = await db.update(ticketsTable).set(body).where(eq(ticketsTable.id, id)).returning();
    if (!ticket) { res.status(404).json({ error: "Not found" }); return; }
    res.json(ticket);
  } catch (err) { req.log.error({ err }); res.status(400).json({ error: "Invalid request" }); }
});

router.delete("/tickets/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    await db.delete(ticketsTable).where(eq(ticketsTable.id, id));
    res.status(204).send();
  } catch (err) { req.log.error({ err }); res.status(500).json({ error: "Failed" }); }
});

export default router;
