import { Router } from "express";
import { db } from "@workspace/db";
import { monitoringMetricsTable, alertsTable, serversTable, vpsTable, nodesTable } from "@workspace/db";
import { eq, count, desc } from "drizzle-orm";
import { insertAlertSchema, insertMonitoringMetricSchema } from "@workspace/db";

const router = Router();

router.get("/monitoring/metrics", async (req, res) => {
  try {
    const { resourceType, resourceId, metric } = req.query as Record<string, string>;
    const all = await db.select().from(monitoringMetricsTable).orderBy(desc(monitoringMetricsTable.recordedAt));
    const filtered = all.filter(m => {
      if (resourceType && m.resourceType !== resourceType) return false;
      if (resourceId && m.resourceId !== parseInt(resourceId)) return false;
      if (metric && m.metric !== metric) return false;
      return true;
    });
    res.json(filtered);
  } catch (err) { req.log.error({ err }); res.status(500).json({ error: "Failed" }); }
});

router.get("/monitoring/summary", async (req, res) => {
  try {
    const nodes = await db.select().from(nodesTable);
    const servers = await db.select().from(serversTable);
    const vps = await db.select().from(vpsTable);
    const [activeAlerts] = await db.select({ count: count() }).from(alertsTable).where(eq(alertsTable.isResolved, false));
    const onlineNodes = nodes.filter(n => n.status === "online").length;
    const runningServers = servers.filter(s => s.status === "running").length;
    const runningVps = vps.filter(v => v.status === "running").length;
    res.json({
      nodes: { total: nodes.length, online: onlineNodes, offline: nodes.length - onlineNodes },
      servers: { total: servers.length, running: runningServers, stopped: servers.length - runningServers },
      vps: { total: vps.length, running: runningVps, stopped: vps.length - runningVps },
      alerts: { active: activeAlerts?.count ?? 0 },
      ram: { usedMb: nodes.reduce((a, n) => a + n.usedRamMb, 0), totalMb: nodes.reduce((a, n) => a + n.totalRamMb, 0) },
      disk: { usedMb: nodes.reduce((a, n) => a + n.usedDiskMb, 0), totalMb: nodes.reduce((a, n) => a + n.totalDiskMb, 0) },
    });
  } catch (err) { req.log.error({ err }); res.status(500).json({ error: "Failed" }); }
});

router.get("/alerts", async (req, res) => {
  try {
    const { isResolved, severity, resourceType } = req.query as Record<string, string>;
    const all = await db.select().from(alertsTable).orderBy(desc(alertsTable.createdAt));
    const filtered = all.filter(a => {
      if (isResolved !== undefined && String(a.isResolved) !== isResolved) return false;
      if (severity && a.severity !== severity) return false;
      if (resourceType && a.resourceType !== resourceType) return false;
      return true;
    });
    res.json(filtered);
  } catch (err) { req.log.error({ err }); res.status(500).json({ error: "Failed" }); }
});

router.post("/alerts", async (req, res) => {
  try {
    const body = insertAlertSchema.parse(req.body);
    const [alert] = await db.insert(alertsTable).values(body).returning();
    res.status(201).json(alert);
  } catch (err) { req.log.error({ err }); res.status(400).json({ error: "Invalid request" }); }
});

router.get("/alerts/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const [alert] = await db.select().from(alertsTable).where(eq(alertsTable.id, id));
    if (!alert) { res.status(404).json({ error: "Not found" }); return; }
    res.json(alert);
  } catch (err) { req.log.error({ err }); res.status(500).json({ error: "Failed" }); }
});

router.patch("/alerts/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const body = insertAlertSchema.partial().parse(req.body);
    const [alert] = await db.update(alertsTable).set(body).where(eq(alertsTable.id, id)).returning();
    if (!alert) { res.status(404).json({ error: "Not found" }); return; }
    res.json(alert);
  } catch (err) { req.log.error({ err }); res.status(400).json({ error: "Invalid request" }); }
});

router.delete("/alerts/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    await db.delete(alertsTable).where(eq(alertsTable.id, id));
    res.status(204).send();
  } catch (err) { req.log.error({ err }); res.status(500).json({ error: "Failed" }); }
});

export default router;
