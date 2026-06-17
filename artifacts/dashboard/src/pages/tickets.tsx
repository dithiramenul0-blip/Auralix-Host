import React, { useState } from "react";
import { useListTickets, useUpdateTicket } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Ticket, Search, CheckCircle, Clock, RefreshCw } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";

const PRIORITY_COLORS: Record<string, string> = {
  urgent: "destructive", high: "outline", medium: "secondary", low: "secondary",
};

const STATUS_COLORS: Record<string, string> = {
  open: "outline", in_progress: "secondary", closed: "secondary", resolved: "secondary",
};

export default function TicketsPage() {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const qc = useQueryClient();
  const { data: tickets, isLoading } = useListTickets({ status: statusFilter === "all" ? undefined : statusFilter });
  const update = useUpdateTicket();

  const filtered = (tickets ?? []).filter(t => {
    const q = search.toLowerCase();
    return t.title?.toLowerCase().includes(q) || String(t.id).includes(q);
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Support Tickets</h1>
          <p className="text-muted-foreground mt-1">Manage support requests and incidents.</p>
        </div>
        <Button variant="outline" size="sm" onClick={() => qc.invalidateQueries()}>
          <RefreshCw className="w-4 h-4 mr-2" /> Refresh
        </Button>
      </div>

      <div className="flex items-center gap-2">
        {["all", "open", "in_progress", "closed"].map(s => (
          <Button key={s} variant={statusFilter === s ? "default" : "outline"} size="sm" onClick={() => setStatusFilter(s)}>
            {s === "all" ? "All" : s.replace("_", " ").replace(/^\w/, c => c.toUpperCase())}
          </Button>
        ))}
      </div>

      <Card className="border-border bg-card">
        <CardHeader className="flex flex-row items-center gap-4">
          <Ticket className="w-5 h-5 text-primary" />
          <CardTitle className="text-lg">Tickets ({filtered.length})</CardTitle>
          <div className="ml-auto relative w-64">
            <Search className="absolute left-2 top-2.5 w-4 h-4 text-muted-foreground" />
            <Input placeholder="Search tickets..." className="pl-8 h-9" value={search} onChange={e => setSearch(e.target.value)} />
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-8 text-center text-muted-foreground">Loading tickets...</div>
          ) : filtered.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground">No tickets found.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border bg-muted/30">
                    <th className="text-left p-3 text-muted-foreground font-medium">ID</th>
                    <th className="text-left p-3 text-muted-foreground font-medium">Subject</th>
                    <th className="text-left p-3 text-muted-foreground font-medium">Category</th>
                    <th className="text-left p-3 text-muted-foreground font-medium">Priority</th>
                    <th className="text-left p-3 text-muted-foreground font-medium">Status</th>
                    <th className="text-left p-3 text-muted-foreground font-medium">Created</th>
                    <th className="text-left p-3 text-muted-foreground font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map(ticket => (
                    <tr key={ticket.id} className="border-b border-border/50 hover:bg-muted/20 transition-colors">
                      <td className="p-3 font-mono text-xs text-muted-foreground">#{ticket.id}</td>
                      <td className="p-3 font-medium max-w-xs truncate">{ticket.title}</td>
                      <td className="p-3 text-muted-foreground">{ticket.category ?? "general"}</td>
                      <td className="p-3"><Badge variant={(PRIORITY_COLORS[ticket.priority ?? "medium"] as any)}>{ticket.priority ?? "medium"}</Badge></td>
                      <td className="p-3"><Badge variant={(STATUS_COLORS[ticket.status ?? "open"] as any)} className={ticket.status === "open" ? "text-yellow-500 border-yellow-500/50" : ""}>{ticket.status ?? "open"}</Badge></td>
                      <td className="p-3 text-muted-foreground text-xs">{ticket.createdAt ? new Date(ticket.createdAt).toLocaleDateString() : "—"}</td>
                      <td className="p-3 flex items-center gap-2">
                        {ticket.status !== "closed" && (
                          <Button size="sm" variant="ghost" title="Close ticket"
                            onClick={() => update.mutate({ id: ticket.id!, data: { status: "closed" } })}>
                            <CheckCircle className="w-4 h-4 text-green-500" />
                          </Button>
                        )}
                        {ticket.status === "open" && (
                          <Button size="sm" variant="ghost" title="Mark in progress"
                            onClick={() => update.mutate({ id: ticket.id!, data: { status: "in_progress" } })}>
                            <Clock className="w-4 h-4 text-blue-500" />
                          </Button>
                        )}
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
