import React from "react";
import { useListAuditLogs } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScrollText, RefreshCw } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";

const ACTION_COLORS: Record<string, string> = {
  "vps.create": "text-green-500", "vps.delete": "text-destructive", "vps.start": "text-blue-500",
  "server.create": "text-green-500", "server.delete": "text-destructive",
  "backup.create": "text-blue-500", "backup.delete": "text-destructive",
  "billing.subscribe": "text-green-500", "billing.cancel": "text-yellow-500",
  "admin.ban": "text-destructive", "admin.unban": "text-green-500",
  "firewall.create": "text-blue-500", "firewall.delete": "text-destructive",
};

export default function AuditPage() {
  const qc = useQueryClient();
  const { data: auditData, isLoading } = useListAuditLogs();

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Audit Log</h1>
          <p className="text-muted-foreground mt-1">Complete history of all platform actions.</p>
        </div>
        <Button variant="outline" size="sm" onClick={() => qc.invalidateQueries()}>
          <RefreshCw className="w-4 h-4 mr-2" /> Refresh
        </Button>
      </div>

      <Card className="border-border bg-card">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <ScrollText className="w-5 h-5 text-primary" />
            Activity Records ({auditData?.total ?? 0})
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? <div className="p-8 text-center text-muted-foreground">Loading audit log...</div> : (auditData?.logs ?? []).length === 0 ? (
            <div className="p-8 text-center text-muted-foreground">No audit records found.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border bg-muted/30">
                    <th className="text-left p-3 text-muted-foreground font-medium">ID</th>
                    <th className="text-left p-3 text-muted-foreground font-medium">User</th>
                    <th className="text-left p-3 text-muted-foreground font-medium">Discord ID</th>
                    <th className="text-left p-3 text-muted-foreground font-medium">Action</th>
                    <th className="text-left p-3 text-muted-foreground font-medium">Resource</th>
                    <th className="text-left p-3 text-muted-foreground font-medium">Details</th>
                    <th className="text-left p-3 text-muted-foreground font-medium">Timestamp</th>
                  </tr>
                </thead>
                <tbody>
                  {(auditData?.logs ?? []).map((log: any) => (
                    <tr key={log.id} className="border-b border-border/50 hover:bg-muted/20 transition-colors">
                      <td className="p-3 font-mono text-xs text-muted-foreground">#{log.id}</td>
                      <td className="p-3 font-mono text-xs">User #{log.userId}</td>
                      <td className="p-3 font-mono text-xs text-muted-foreground">{log.discordId ?? "—"}</td>
                      <td className="p-3">
                        <span className={`font-mono text-xs font-semibold ${ACTION_COLORS[log.action] ?? "text-foreground"}`}>
                          {log.action}
                        </span>
                      </td>
                      <td className="p-3">
                        {log.resourceType ? (
                          <Badge variant="outline">{log.resourceType} #{log.resourceId}</Badge>
                        ) : "—"}
                      </td>
                      <td className="p-3 text-muted-foreground text-xs max-w-xs truncate">{log.details ?? "—"}</td>
                      <td className="p-3 text-muted-foreground text-xs">
                        {log.createdAt ? new Date(log.createdAt).toLocaleString() : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
