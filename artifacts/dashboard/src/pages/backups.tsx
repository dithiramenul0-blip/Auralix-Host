import React, { useState } from "react";
import { useListBackups } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Database, CheckCircle, Clock, XCircle, RefreshCw } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";

function formatBytes(mb: number): string {
  if (mb >= 1024) return `${(mb / 1024).toFixed(1)} GB`;
  return `${mb} MB`;
}

export default function BackupsPage() {
  const [typeFilter, setTypeFilter] = useState("all");
  const qc = useQueryClient();
  const { data: backups, isLoading } = useListBackups({});

  const filtered = (backups ?? []).filter(b => typeFilter === "all" || b.type === typeFilter);
  const completed = (backups ?? []).filter(b => b.status === "completed").length;
  const failed = (backups ?? []).filter(b => b.status === "failed").length;
  const pending = (backups ?? []).filter(b => b.status === "pending").length;

  function statusIcon(status: string) {
    if (status === "completed") return <CheckCircle className="w-4 h-4 text-green-500" />;
    if (status === "failed") return <XCircle className="w-4 h-4 text-destructive" />;
    return <Clock className="w-4 h-4 text-yellow-500" />;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Backups</h1>
          <p className="text-muted-foreground mt-1">Server and VPS backup management.</p>
        </div>
        <Button variant="outline" size="sm" onClick={() => qc.invalidateQueries()}>
          <RefreshCw className="w-4 h-4 mr-2" /> Refresh
        </Button>
      </div>

      <div className="grid grid-cols-3 gap-4">
        <Card className="border-border bg-card">
          <CardContent className="pt-6 flex items-center gap-3">
            <CheckCircle className="w-8 h-8 text-green-500" />
            <div><div className="text-2xl font-bold">{completed}</div><div className="text-xs text-muted-foreground">Completed</div></div>
          </CardContent>
        </Card>
        <Card className="border-border bg-card">
          <CardContent className="pt-6 flex items-center gap-3">
            <Clock className="w-8 h-8 text-yellow-500" />
            <div><div className="text-2xl font-bold">{pending}</div><div className="text-xs text-muted-foreground">Pending</div></div>
          </CardContent>
        </Card>
        <Card className="border-border bg-card">
          <CardContent className="pt-6 flex items-center gap-3">
            <XCircle className="w-8 h-8 text-destructive" />
            <div><div className="text-2xl font-bold">{failed}</div><div className="text-xs text-muted-foreground">Failed</div></div>
          </CardContent>
        </Card>
      </div>

      <div className="flex items-center gap-2">
        {["all", "server", "vps", "full", "incremental", "snapshot"].map(t => (
          <Button key={t} variant={typeFilter === t ? "default" : "outline"} size="sm" onClick={() => setTypeFilter(t)}>
            {t.charAt(0).toUpperCase() + t.slice(1)}
          </Button>
        ))}
      </div>

      <Card className="border-border bg-card">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Database className="w-5 h-5 text-primary" />
            Backup Records ({filtered.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? <div className="p-8 text-center text-muted-foreground">Loading backups...</div> : filtered.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground">No backups found.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border bg-muted/30">
                    <th className="text-left p-3 text-muted-foreground font-medium">ID</th>
                    <th className="text-left p-3 text-muted-foreground font-medium">Name</th>
                    <th className="text-left p-3 text-muted-foreground font-medium">Type</th>
                    <th className="text-left p-3 text-muted-foreground font-medium">Resource</th>
                    <th className="text-left p-3 text-muted-foreground font-medium">Size</th>
                    <th className="text-left p-3 text-muted-foreground font-medium">Status</th>
                    <th className="text-left p-3 text-muted-foreground font-medium">Created</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map(b => (
                    <tr key={b.id} className="border-b border-border/50 hover:bg-muted/20 transition-colors">
                      <td className="p-3 font-mono text-xs text-muted-foreground">#{b.id}</td>
                      <td className="p-3 font-medium">{b.name}</td>
                      <td className="p-3"><Badge variant="outline">{b.type}</Badge></td>
                      <td className="p-3 text-muted-foreground text-xs">
                        {b.serverId ? `Server #${b.serverId}` : b.vpsId ? `VPS #${b.vpsId}` : "—"}
                      </td>
                      <td className="p-3 text-muted-foreground">{b.sizeMb ? formatBytes(b.sizeMb) : "—"}</td>
                      <td className="p-3">
                        <div className="flex items-center gap-1.5">
                          {statusIcon(b.status ?? "pending")}
                          <span className={b.status === "completed" ? "text-green-500" : b.status === "failed" ? "text-destructive" : "text-yellow-500"}>
                            {b.status ?? "pending"}
                          </span>
                        </div>
                      </td>
                      <td className="p-3 text-muted-foreground text-xs">{b.createdAt ? new Date(b.createdAt).toLocaleDateString() : "—"}</td>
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
