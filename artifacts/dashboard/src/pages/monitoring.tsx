import React, { useState } from "react";
import { useListAlerts, useUpdateAlert, useGetMonitoringSummary } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Activity, AlertTriangle, CheckCircle, Server, HardDrive, RefreshCw } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";

function ResourceBar({ label, used, total, unit = "MB" }: { label: string; used: number; total: number; unit?: string }) {
  const pct = total > 0 ? Math.min(100, (used / total) * 100) : 0;
  const color = pct > 85 ? "bg-destructive" : pct > 65 ? "bg-yellow-500" : "bg-primary";
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-sm">
        <span className="text-muted-foreground">{label}</span>
        <span className="font-mono text-xs">{used.toLocaleString()} / {total.toLocaleString()} {unit} ({pct.toFixed(1)}%)</span>
      </div>
      <div className="h-2 bg-muted rounded-full overflow-hidden">
        <div className={`h-full ${color} rounded-full transition-all`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

const SEVERITY_COLORS: Record<string, string> = { critical: "destructive", high: "destructive", medium: "outline", low: "secondary" };

export default function MonitoringPage() {
  const [resolved, setResolved] = useState(false);
  const qc = useQueryClient();
  const { data: summary, isLoading: summaryLoading } = useGetMonitoringSummary();
  const { data: alerts, isLoading: alertsLoading } = useListAlerts({ resolved });
  const update = useUpdateAlert();

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Monitoring & Alerts</h1>
          <p className="text-muted-foreground mt-1">Real-time platform health and alerting.</p>
        </div>
        <Button variant="outline" size="sm" onClick={() => qc.invalidateQueries()}>
          <RefreshCw className="w-4 h-4 mr-2" /> Refresh
        </Button>
      </div>

      {!summaryLoading && summary && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card className="border-border bg-card">
            <CardContent className="pt-6">
              <div className="flex items-center gap-2 mb-1">
                <Server className="w-4 h-4 text-primary" />
                <span className="text-sm text-muted-foreground">Nodes</span>
              </div>
              <div className="text-2xl font-bold">{(summary as any).nodes?.online ?? 0} <span className="text-sm text-muted-foreground">/ {(summary as any).nodes?.total ?? 0}</span></div>
              <p className="text-xs text-green-500">online</p>
            </CardContent>
          </Card>
          <Card className="border-border bg-card">
            <CardContent className="pt-6">
              <div className="flex items-center gap-2 mb-1">
                <Server className="w-4 h-4 text-primary" />
                <span className="text-sm text-muted-foreground">Servers</span>
              </div>
              <div className="text-2xl font-bold">{(summary as any).servers?.running ?? 0} <span className="text-sm text-muted-foreground">/ {(summary as any).servers?.total ?? 0}</span></div>
              <p className="text-xs text-green-500">running</p>
            </CardContent>
          </Card>
          <Card className="border-border bg-card">
            <CardContent className="pt-6">
              <div className="flex items-center gap-2 mb-1">
                <HardDrive className="w-4 h-4 text-primary" />
                <span className="text-sm text-muted-foreground">VPS</span>
              </div>
              <div className="text-2xl font-bold">{(summary as any).vps?.running ?? 0} <span className="text-sm text-muted-foreground">/ {(summary as any).vps?.total ?? 0}</span></div>
              <p className="text-xs text-green-500">running</p>
            </CardContent>
          </Card>
          <Card className={`border-border bg-card ${(summary as any).alerts?.active > 0 ? "border-destructive" : ""}`}>
            <CardContent className="pt-6">
              <div className="flex items-center gap-2 mb-1">
                <AlertTriangle className="w-4 h-4 text-destructive" />
                <span className="text-sm text-muted-foreground">Active Alerts</span>
              </div>
              <div className="text-2xl font-bold text-destructive">{(summary as any).alerts?.active ?? 0}</div>
              <p className="text-xs text-muted-foreground">unresolved</p>
            </CardContent>
          </Card>
        </div>
      )}

      {!summaryLoading && summary && (
        <Card className="border-border bg-card">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Activity className="w-5 h-5 text-primary" />
              Resource Utilization
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <ResourceBar label="Total RAM" used={(summary as any).ram?.usedMb ?? 0} total={(summary as any).ram?.totalMb ?? 1} unit="MB" />
            <ResourceBar label="Total Disk" used={(summary as any).disk?.usedMb ?? 0} total={(summary as any).disk?.totalMb ?? 1} unit="MB" />
          </CardContent>
        </Card>
      )}

      <div className="flex items-center gap-2">
        <Button variant={!resolved ? "default" : "outline"} size="sm" onClick={() => setResolved(false)}>Active Alerts</Button>
        <Button variant={resolved ? "default" : "outline"} size="sm" onClick={() => setResolved(true)}>Resolved</Button>
      </div>

      <Card className="border-border bg-card">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <AlertTriangle className="w-5 h-5 text-primary" />
            {resolved ? "Resolved" : "Active"} Alerts ({(alerts ?? []).length})
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {alertsLoading ? <div className="p-8 text-center text-muted-foreground">Loading alerts...</div> : (alerts ?? []).length === 0 ? (
            <div className="p-8 text-center text-muted-foreground">No {resolved ? "resolved" : "active"} alerts.</div>
          ) : (
            <div className="space-y-0">
              {(alerts ?? []).map((alert: any) => (
                <div key={alert.id} className="flex items-start gap-3 p-4 border-b border-border/50 hover:bg-muted/20">
                  <AlertTriangle className={`w-4 h-4 mt-0.5 ${alert.severity === "critical" || alert.severity === "high" ? "text-destructive" : "text-yellow-500"}`} />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-medium text-sm">{alert.title ?? "Alert"}</span>
                      <Badge variant={(SEVERITY_COLORS[alert.severity ?? "medium"] as any)}>{alert.severity ?? "medium"}</Badge>
                      <span className="text-xs text-muted-foreground">{alert.resourceType} #{alert.resourceId}</span>
                    </div>
                    <p className="text-xs text-muted-foreground">{alert.message}</p>
                  </div>
                  {!alert.isResolved && (
                    <Button size="sm" variant="ghost" onClick={() => update.mutate({ id: alert.id, data: { isResolved: true } })}>
                      <CheckCircle className="w-4 h-4 text-green-500" />
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
