import React, { useState } from "react";
import { useListBilling, useListSubscriptions } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CreditCard, DollarSign, TrendingUp, RefreshCw } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";

export default function BillingPage() {
  const [view, setView] = useState<"invoices" | "subscriptions">("invoices");
  const qc = useQueryClient();
  const { data: billing, isLoading: billingLoading } = useListBilling({});
  const { data: subs, isLoading: subsLoading } = useListSubscriptions({});

  const totalRevenue = (billing ?? []).filter(b => b.status === "paid").reduce((acc, b) => acc + parseFloat(String(b.amount ?? "0")), 0);
  const totalPending = (billing ?? []).filter(b => b.status === "pending").reduce((acc, b) => acc + parseFloat(String(b.amount ?? "0")), 0);
  const activeSubs = (subs ?? []).filter(s => s.status === "active").length;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Billing & Revenue</h1>
          <p className="text-muted-foreground mt-1">Invoices, subscriptions, and financial overview.</p>
        </div>
        <Button variant="outline" size="sm" onClick={() => qc.invalidateQueries()}>
          <RefreshCw className="w-4 h-4 mr-2" /> Refresh
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="border-border bg-card">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Total Revenue</CardTitle>
            <DollarSign className="w-4 h-4 text-green-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-500">${totalRevenue.toFixed(2)}</div>
            <p className="text-xs text-muted-foreground mt-1">Collected payments</p>
          </CardContent>
        </Card>
        <Card className="border-border bg-card">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Pending</CardTitle>
            <TrendingUp className="w-4 h-4 text-yellow-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-yellow-500">${totalPending.toFixed(2)}</div>
            <p className="text-xs text-muted-foreground mt-1">Awaiting collection</p>
          </CardContent>
        </Card>
        <Card className="border-border bg-card">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Active Subscriptions</CardTitle>
            <CreditCard className="w-4 h-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{activeSubs}</div>
            <p className="text-xs text-muted-foreground mt-1">Recurring plans</p>
          </CardContent>
        </Card>
      </div>

      <div className="flex items-center gap-2">
        <Button variant={view === "invoices" ? "default" : "outline"} size="sm" onClick={() => setView("invoices")}>Invoices</Button>
        <Button variant={view === "subscriptions" ? "default" : "outline"} size="sm" onClick={() => setView("subscriptions")}>Subscriptions</Button>
      </div>

      {view === "invoices" && (
        <Card className="border-border bg-card">
          <CardHeader><CardTitle className="text-lg">Invoices ({(billing ?? []).length})</CardTitle></CardHeader>
          <CardContent className="p-0">
            {billingLoading ? <div className="p-8 text-center text-muted-foreground">Loading...</div> : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border bg-muted/30">
                      <th className="text-left p-3 text-muted-foreground font-medium">ID</th>
                      <th className="text-left p-3 text-muted-foreground font-medium">User</th>
                      <th className="text-left p-3 text-muted-foreground font-medium">Amount</th>
                      <th className="text-left p-3 text-muted-foreground font-medium">Type</th>
                      <th className="text-left p-3 text-muted-foreground font-medium">Status</th>
                      <th className="text-left p-3 text-muted-foreground font-medium">Description</th>
                      <th className="text-left p-3 text-muted-foreground font-medium">Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(billing ?? []).map(b => (
                      <tr key={b.id} className="border-b border-border/50 hover:bg-muted/20 transition-colors">
                        <td className="p-3 font-mono text-xs text-muted-foreground">#{b.id}</td>
                        <td className="p-3 font-mono text-xs">User #{b.userId}</td>
                        <td className="p-3 font-bold text-green-500">${parseFloat(String(b.amount ?? "0")).toFixed(2)}</td>
                        <td className="p-3"><Badge variant="outline">{b.type ?? "invoice"}</Badge></td>
                        <td className="p-3">
                          <Badge variant={b.status === "paid" ? "outline" : b.status === "pending" ? "secondary" : "destructive"}
                            className={b.status === "paid" ? "text-green-500 border-green-500/50" : ""}>
                            {b.status ?? "pending"}
                          </Badge>
                        </td>
                        <td className="p-3 text-muted-foreground max-w-xs truncate">{b.description}</td>
                        <td className="p-3 text-muted-foreground text-xs">{b.createdAt ? new Date(b.createdAt).toLocaleDateString() : "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {view === "subscriptions" && (
        <Card className="border-border bg-card">
          <CardHeader><CardTitle className="text-lg">Subscriptions ({(subs ?? []).length})</CardTitle></CardHeader>
          <CardContent className="p-0">
            {subsLoading ? <div className="p-8 text-center text-muted-foreground">Loading...</div> : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border bg-muted/30">
                      <th className="text-left p-3 text-muted-foreground font-medium">ID</th>
                      <th className="text-left p-3 text-muted-foreground font-medium">User</th>
                      <th className="text-left p-3 text-muted-foreground font-medium">Plan</th>
                      <th className="text-left p-3 text-muted-foreground font-medium">Price</th>
                      <th className="text-left p-3 text-muted-foreground font-medium">RAM</th>
                      <th className="text-left p-3 text-muted-foreground font-medium">Servers</th>
                      <th className="text-left p-3 text-muted-foreground font-medium">Status</th>
                      <th className="text-left p-3 text-muted-foreground font-medium">Renews</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(subs ?? []).map(s => (
                      <tr key={s.id} className="border-b border-border/50 hover:bg-muted/20 transition-colors">
                        <td className="p-3 font-mono text-xs text-muted-foreground">#{s.id}</td>
                        <td className="p-3 font-mono text-xs">User #{s.userId}</td>
                        <td className="p-3 font-semibold">{s.planName}</td>
                        <td className="p-3 text-green-500 font-mono">${parseFloat(String(s.price ?? "0")).toFixed(2)}/mo</td>
                        <td className="p-3 text-muted-foreground">{s.ramMb ? `${s.ramMb / 1024}GB` : "—"}</td>
                        <td className="p-3 text-muted-foreground">{s.serverLimit ?? 1}</td>
                        <td className="p-3">
                          <Badge variant={s.status === "active" ? "outline" : "secondary"}
                            className={s.status === "active" ? "text-green-500 border-green-500/50" : ""}>
                            {s.status ?? "active"}
                          </Badge>
                        </td>
                        <td className="p-3 text-muted-foreground text-xs">{s.renewsAt ? new Date(s.renewsAt).toLocaleDateString() : "—"}</td>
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
