import { Router } from "express";
import { db } from "@workspace/db";
import { guildsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { insertGuildSchema } from "@workspace/db";

const router = Router();

router.get("/guilds", async (req, res) => {
  try {
    const guilds = await db.select().from(guildsTable).orderBy(guildsTable.name);
    res.json(guilds);
  } catch (err) { req.log.error({ err }); res.status(500).json({ error: "Failed" }); }
});

router.post("/guilds", async (req, res) => {
  try {
    const body = insertGuildSchema.parse(req.body);
    const [guild] = await db.insert(guildsTable).values(body).returning();
    res.status(201).json(guild);
  } catch (err) { req.log.error({ err }); res.status(400).json({ error: "Invalid request" }); }
});

router.get("/guilds/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const [guild] = await db.select().from(guildsTable).where(eq(guildsTable.id, id));
    if (!guild) { res.status(404).json({ error: "Not found" }); return; }
    res.json(guild);
  } catch (err) { req.log.error({ err }); res.status(500).json({ error: "Failed" }); }
});

router.patch("/guilds/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const body = insertGuildSchema.partial().parse(req.body);
    const [guild] = await db.update(guildsTable).set(body).where(eq(guildsTable.id, id)).returning();
    if (!guild) { res.status(404).json({ error: "Not found" }); return; }
    res.json(guild);
  } catch (err) { req.log.error({ err }); res.status(400).json({ error: "Invalid request" }); }
});

router.delete("/guilds/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    await db.delete(guildsTable).where(eq(guildsTable.id, id));
    res.status(204).send();
  } catch (err) { req.log.error({ err }); res.status(500).json({ error: "Failed" }); }
});

export default router;
