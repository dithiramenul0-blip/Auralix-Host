import { Router } from "express";
import { db } from "@workspace/db";
import { usersTable, serversTable, vpsTable, nodesTable, commandUsageLogsTable, alertsTable, billingTable, ticketsTable } from "@workspace/db";
import { eq, count, sum, desc } from "drizzle-orm";
import { GetStatsOverviewResponse, GetResourceUsageResponse, GetCommandStatsResponse } from "@workspace/api-zod";

const router = Router();

router.get("/stats/overview", async (req, res) => {
  try {
    const [totalUsers] = await db.select({ count: count() }).from(usersTable);
    const [totalServers] = await db.select({ count: count() }).from(serversTable);
    const [totalVps] = await db.select({ count: count() }).from(vpsTable);
    const [totalNodes] = await db.select({ count: count() }).from(nodesTable);
    const nodes = await db.select({ totalRam: nodesTable.totalRamMb, usedRam: nodesTable.usedRamMb, totalDisk: nodesTable.totalDiskMb, usedDisk: nodesTable.usedDiskMb, serverCount: nodesTable.serverCount }).from(nodesTable);
    const totalRam = nodes.reduce((a, n) => a + n.totalRam, 0);
    const usedRam = nodes.reduce((a, n) => a + n.usedRam, 0);
    const totalDisk = nodes.reduce((a, n) => a + n.totalDisk, 0);
    const usedDisk = nodes.reduce((a, n) => a + n.usedDisk, 0);
    const [activeAlerts] = await db.select({ count: count() }).from(alertsTable).where(eq(alertsTable.isResolved, false));
    const [openTickets] = await db.select({ count: count() }).from(ticketsTable).where(eq(ticketsTable.status, "open"));
    const [totalRevenue] = await db.select({ total: sum(billingTable.amount) }).from(billingTable).where(eq(billingTable.status, "paid"));
    const [cmdCount] = await db.select({ count: count() }).from(commandUsageLogsTable);

    const data = GetStatsOverviewResponse.parse({
      totalUsers: totalUsers?.count ?? 0,
      totalServers: totalServers?.count ?? 0,
      totalVps: totalVps?.count ?? 0,
      totalNodes: totalNodes?.count ?? 0,
      ramUsedMb: usedRam,
      ramTotalMb: totalRam,
      diskUsedMb: usedDisk,
      diskTotalMb: totalDisk,
      activeAlerts: activeAlerts?.count ?? 0,
      openTickets: openTickets?.count ?? 0,
      totalRevenue: parseFloat(totalRevenue?.total ?? "0"),
      commandsExecuted: cmdCount?.count ?? 0,
    });
    res.json(data);
  } catch (err) {
    req.log.error({ err });
    res.status(500).json({ error: "Failed to load stats" });
  }
});

router.get("/stats/resources", async (req, res) => {
  try {
    const nodes = await db.select().from(nodesTable);
    const data = GetResourceUsageResponse.parse({
      nodes: nodes.map(n => ({
        id: n.id,
        name: n.name,
        cpuPercent: Math.random() * 80,
        ramUsedMb: n.usedRamMb,
        ramTotalMb: n.totalRamMb,
        diskUsedMb: n.usedDiskMb,
        diskTotalMb: n.totalDiskMb,
        serverCount: n.serverCount,
        status: n.status,
      })),
    });
    res.json(data);
  } catch (err) {
    req.log.error({ err });
    res.status(500).json({ error: "Failed to load resource usage" });
  }
});

router.get("/stats/commands", async (req, res) => {
  try {
    const logs = await db.select().from(commandUsageLogsTable).orderBy(desc(commandUsageLogsTable.executedAt));
    const counts: Record<string, number> = {};
    for (const l of logs) {
      counts[l.commandName] = (counts[l.commandName] ?? 0) + 1;
    }
    const top = Object.entries(counts).sort(([, a], [, b]) => b - a).slice(0, 20).map(([name, uses]) => ({ name, uses }));
    const data = GetCommandStatsResponse.parse({ topCommands: top, totalExecutions: logs.length });
    res.json(data);
  } catch (err) {
    req.log.error({ err });
    res.status(500).json({ error: "Failed to load command stats" });
  }
});

export default router;
