import React, { useState } from "react";
import { useListAllocations, useListEggs, useListNests } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Cpu, Package, FolderTree, RefreshCw } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";

export default function AllocationsPage() {
  const [view, setView] = useState<"allocations" | "eggs" | "nests">("allocations");
  const qc = useQueryClient();
  const { data: allocations, isLoading: allocLoading } = useListAllocations({});
  const { data: eggs, isLoading: eggsLoading } = useListEggs({});
  const { data: nests, isLoading: nestsLoading } = useListNests();

  const freeAllocs = (allocations ?? []).filter((a: any) => !a.isAssigned).length;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Allocations & Eggs</h1>
          <p className="text-muted-foreground mt-1">Port allocations, game eggs, and nests.</p>
        </div>
        <Button variant="outline" size="sm" onClick={() => qc.invalidateQueries()}>
          <RefreshCw className="w-4 h-4 mr-2" /> Refresh
        </Button>
      </div>

      <div className="grid grid-cols-3 gap-4">
        <Card className="border-border bg-card">
          <CardContent className="pt-6 flex items-center gap-3">
            <Cpu className="w-8 h-8 text-primary" />
            <div><div className="text-2xl font-bold">{(allocations ?? []).length}</div><div className="text-xs text-muted-foreground">Total Allocations</div></div>
          </CardContent>
        </Card>
        <Card className="border-border bg-card">
          <CardContent className="pt-6 flex items-center gap-3">
            <Cpu className="w-8 h-8 text-green-500" />
            <div><div className="text-2xl font-bold text-green-500">{freeAllocs}</div><div className="text-xs text-muted-foreground">Free Allocations</div></div>
          </CardContent>
        </Card>
        <Card className="border-border bg-card">
          <CardContent className="pt-6 flex items-center gap-3">
            <Package className="w-8 h-8 text-blue-500" />
            <div><div className="text-2xl font-bold">{(eggs ?? []).length}</div><div className="text-xs text-muted-foreground">Available Eggs</div></div>
          </CardContent>
        </Card>
      </div>

      <div className="flex items-center gap-2">
        <Button variant={view === "allocations" ? "default" : "outline"} size="sm" onClick={() => setView("allocations")}>
          <Cpu className="w-4 h-4 mr-2" /> Allocations
        </Button>
        <Button variant={view === "eggs" ? "default" : "outline"} size="sm" onClick={() => setView("eggs")}>
          <Package className="w-4 h-4 mr-2" /> Eggs
        </Button>
        <Button variant={view === "nests" ? "default" : "outline"} size="sm" onClick={() => setView("nests")}>
          <FolderTree className="w-4 h-4 mr-2" /> Nests
        </Button>
      </div>

      {view === "allocations" && (
        <Card className="border-border bg-card">
          <CardHeader><CardTitle className="text-lg">Port Allocations ({(allocations ?? []).length})</CardTitle></CardHeader>
          <CardContent className="p-0">
            {allocLoading ? <div className="p-8 text-center text-muted-foreground">Loading...</div> : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border bg-muted/30">
                      <th className="text-left p-3 text-muted-foreground font-medium">ID</th>
                      <th className="text-left p-3 text-muted-foreground font-medium">Node</th>
                      <th className="text-left p-3 text-muted-foreground font-medium">IP Address</th>
                      <th className="text-left p-3 text-muted-foreground font-medium">Port</th>
                      <th className="text-left p-3 text-muted-foreground font-medium">Alias</th>
                      <th className="text-left p-3 text-muted-foreground font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(allocations ?? []).map((a: any) => (
                      <tr key={a.id} className="border-b border-border/50 hover:bg-muted/20">
                        <td className="p-3 font-mono text-xs text-muted-foreground">#{a.id}</td>
                        <td className="p-3 text-muted-foreground">Node #{a.nodeId}</td>
                        <td className="p-3 font-mono text-xs">{a.ipAddress}</td>
                        <td className="p-3 font-mono text-xs font-bold">{a.port}</td>
                        <td className="p-3 text-muted-foreground">{a.alias ?? "—"}</td>
                        <td className="p-3">
                          <Badge variant={a.isAssigned ? "secondary" : "outline"}
                            className={!a.isAssigned ? "text-green-500 border-green-500/50" : ""}>
                            {a.isAssigned ? "Assigned" : "Free"}
                          </Badge>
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

      {view === "eggs" && (
        <Card className="border-border bg-card">
          <CardHeader><CardTitle className="text-lg">Game Eggs ({(eggs ?? []).length})</CardTitle></CardHeader>
          <CardContent className="p-0">
            {eggsLoading ? <div className="p-8 text-center text-muted-foreground">Loading...</div> : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border bg-muted/30">
                      <th className="text-left p-3 text-muted-foreground font-medium">ID</th>
                      <th className="text-left p-3 text-muted-foreground font-medium">Name</th>
                      <th className="text-left p-3 text-muted-foreground font-medium">Nest</th>
                      <th className="text-left p-3 text-muted-foreground font-medium">Docker Image</th>
                      <th className="text-left p-3 text-muted-foreground font-medium">Description</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(eggs ?? []).map((e: any) => (
                      <tr key={e.id} className="border-b border-border/50 hover:bg-muted/20">
                        <td className="p-3 font-mono text-xs text-muted-foreground">#{e.id}</td>
                        <td className="p-3 font-medium">{e.name}</td>
                        <td className="p-3 text-muted-foreground">Nest #{e.nestId}</td>
                        <td className="p-3 font-mono text-xs text-muted-foreground truncate max-w-xs">{e.dockerImage ?? "—"}</td>
                        <td className="p-3 text-muted-foreground text-xs max-w-xs truncate">{e.description ?? "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {view === "nests" && (
        <Card className="border-border bg-card">
          <CardHeader><CardTitle className="text-lg">Nests ({(nests ?? []).length})</CardTitle></CardHeader>
          <CardContent className="p-0">
            {nestsLoading ? <div className="p-8 text-center text-muted-foreground">Loading...</div> : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border bg-muted/30">
                      <th className="text-left p-3 text-muted-foreground font-medium">ID</th>
                      <th className="text-left p-3 text-muted-foreground font-medium">Name</th>
                      <th className="text-left p-3 text-muted-foreground font-medium">Description</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(nests ?? []).map((n: any) => (
                      <tr key={n.id} className="border-b border-border/50 hover:bg-muted/20">
                        <td className="p-3 font-mono text-xs text-muted-foreground">#{n.id}</td>
                        <td className="p-3 font-medium">{n.name}</td>
                        <td className="p-3 text-muted-foreground text-xs">{n.description ?? "—"}</td>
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
