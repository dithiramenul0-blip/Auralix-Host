import React, { useState } from "react";
import { useListNetworks, useListFirewalls, useDeleteFirewallRule } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Network, Shield, Trash2, RefreshCw } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";

export default function NetworksPage() {
  const [view, setView] = useState<"networks" | "firewalls">("networks");
  const qc = useQueryClient();
  const { data: networks, isLoading: netLoading } = useListNetworks();
  const { data: firewalls, isLoading: fwLoading } = useListFirewalls();
  const delFw = useDeleteFirewallRule();

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Networks & Firewalls</h1>
          <p className="text-muted-foreground mt-1">Network topology and firewall rule management.</p>
        </div>
        <Button variant="outline" size="sm" onClick={() => qc.invalidateQueries()}>
          <RefreshCw className="w-4 h-4 mr-2" /> Refresh
        </Button>
      </div>

      <div className="flex items-center gap-2">
        <Button variant={view === "networks" ? "default" : "outline"} size="sm" onClick={() => setView("networks")}>
          <Network className="w-4 h-4 mr-2" /> Networks
        </Button>
        <Button variant={view === "firewalls" ? "default" : "outline"} size="sm" onClick={() => setView("firewalls")}>
          <Shield className="w-4 h-4 mr-2" /> Firewall Rules
        </Button>
      </div>

      {view === "networks" && (
        <Card className="border-border bg-card">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Network className="w-5 h-5 text-primary" />
              Networks ({(networks ?? []).length})
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {netLoading ? <div className="p-8 text-center text-muted-foreground">Loading...</div> : (networks ?? []).length === 0 ? (
              <div className="p-8 text-center text-muted-foreground">No networks configured.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border bg-muted/30">
                      <th className="text-left p-3 text-muted-foreground font-medium">ID</th>
                      <th className="text-left p-3 text-muted-foreground font-medium">Name</th>
                      <th className="text-left p-3 text-muted-foreground font-medium">CIDR</th>
                      <th className="text-left p-3 text-muted-foreground font-medium">Type</th>
                      <th className="text-left p-3 text-muted-foreground font-medium">Gateway</th>
                      <th className="text-left p-3 text-muted-foreground font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(networks ?? []).map((n: any) => (
                      <tr key={n.id} className="border-b border-border/50 hover:bg-muted/20 transition-colors">
                        <td className="p-3 font-mono text-xs text-muted-foreground">#{n.id}</td>
                        <td className="p-3 font-medium">{n.name}</td>
                        <td className="p-3 font-mono text-xs">{n.cidr ?? "—"}</td>
                        <td className="p-3"><Badge variant="outline">{n.type ?? "private"}</Badge></td>
                        <td className="p-3 font-mono text-xs text-muted-foreground">{n.gateway ?? "—"}</td>
                        <td className="p-3">
                          <Badge variant="outline" className={n.status === "active" ? "text-green-500 border-green-500/50" : ""}>{n.status ?? "active"}</Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {view === "firewalls" && (
        <Card className="border-border bg-card">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Shield className="w-5 h-5 text-primary" />
              Firewall Rules ({(firewalls ?? []).length})
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {fwLoading ? <div className="p-8 text-center text-muted-foreground">Loading...</div> : (firewalls ?? []).length === 0 ? (
              <div className="p-8 text-center text-muted-foreground">No firewall rules configured.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border bg-muted/30">
                      <th className="text-left p-3 text-muted-foreground font-medium">Priority</th>
                      <th className="text-left p-3 text-muted-foreground font-medium">Action</th>
                      <th className="text-left p-3 text-muted-foreground font-medium">Protocol</th>
                      <th className="text-left p-3 text-muted-foreground font-medium">Source IP</th>
                      <th className="text-left p-3 text-muted-foreground font-medium">Port</th>
                      <th className="text-left p-3 text-muted-foreground font-medium">Direction</th>
                      <th className="text-left p-3 text-muted-foreground font-medium">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(firewalls ?? []).map((rule: any) => (
                      <tr key={rule.id} className="border-b border-border/50 hover:bg-muted/20 transition-colors">
                        <td className="p-3 font-mono text-xs font-bold">{rule.priority ?? 0}</td>
                        <td className="p-3">
                          <Badge variant={rule.action === "allow" ? "outline" : "destructive"}
                            className={rule.action === "allow" ? "text-green-500 border-green-500/50" : ""}>
                            {rule.action ?? "allow"}
                          </Badge>
                        </td>
                        <td className="p-3 font-mono text-xs uppercase">{rule.protocol ?? "tcp"}</td>
                        <td className="p-3 font-mono text-xs">{rule.sourceIp ?? "0.0.0.0/0"}</td>
                        <td className="p-3 font-mono text-xs">{rule.portRange ?? "any"}</td>
                        <td className="p-3"><Badge variant="secondary">{rule.direction ?? "inbound"}</Badge></td>
                        <td className="p-3">
                          <Button size="sm" variant="ghost" onClick={() => delFw.mutate({ id: rule.id })}>
                            <Trash2 className="w-4 h-4 text-destructive" />
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
