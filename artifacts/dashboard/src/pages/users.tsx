import React, { useState } from "react";
import { useListUsers, useDeleteUser, useUpdateUser } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Users, Search, ShieldCheck, Ban, RefreshCw } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";

export default function UsersPage() {
  const [search, setSearch] = useState("");
  const qc = useQueryClient();
  const { data: users, isLoading } = useListUsers({});
  const del = useDeleteUser();
  const update = useUpdateUser();

  const filtered = (users ?? []).filter(u => {
    const q = search.toLowerCase();
    return u.discordId?.toLowerCase().includes(q) || u.username?.toLowerCase().includes(q) || String(u.id).includes(q);
  });

  function roleBadge(role: string) {
    const map: Record<string, string> = { admin: "destructive", moderator: "outline", user: "secondary" };
    return <Badge variant={(map[role] as any) ?? "secondary"}>{role}</Badge>;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Personnel</h1>
          <p className="text-muted-foreground mt-1">Manage platform users and permissions.</p>
        </div>
        <Button variant="outline" size="sm" onClick={() => qc.invalidateQueries()}>
          <RefreshCw className="w-4 h-4 mr-2" /> Refresh
        </Button>
      </div>

      <Card className="border-border bg-card">
        <CardHeader className="flex flex-row items-center gap-4">
          <Users className="w-5 h-5 text-primary" />
          <CardTitle className="text-lg">All Users ({filtered.length})</CardTitle>
          <div className="ml-auto relative w-64">
            <Search className="absolute left-2 top-2.5 w-4 h-4 text-muted-foreground" />
            <Input placeholder="Search by ID, name..." className="pl-8 h-9" value={search} onChange={e => setSearch(e.target.value)} />
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-8 text-center text-muted-foreground">Loading personnel data...</div>
          ) : filtered.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground">No users found.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border bg-muted/30">
                    <th className="text-left p-3 text-muted-foreground font-medium">ID</th>
                    <th className="text-left p-3 text-muted-foreground font-medium">Discord ID</th>
                    <th className="text-left p-3 text-muted-foreground font-medium">Username</th>
                    <th className="text-left p-3 text-muted-foreground font-medium">Role</th>
                    <th className="text-left p-3 text-muted-foreground font-medium">Credits</th>
                    <th className="text-left p-3 text-muted-foreground font-medium">Status</th>
                    <th className="text-left p-3 text-muted-foreground font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map(user => (
                    <tr key={user.id} className="border-b border-border/50 hover:bg-muted/20 transition-colors">
                      <td className="p-3 font-mono text-xs text-muted-foreground">#{user.id}</td>
                      <td className="p-3 font-mono text-xs">{user.discordId ?? "—"}</td>
                      <td className="p-3 font-medium">{user.username ?? "Unknown"}</td>
                      <td className="p-3">{roleBadge(user.role ?? "user")}</td>
                      <td className="p-3 text-yellow-500 font-mono">{user.credits ?? 0}</td>
                      <td className="p-3">
                        {user.isBanned ? <Badge variant="destructive">Banned</Badge> : <Badge variant="outline" className="text-green-500 border-green-500/50">Active</Badge>}
                      </td>
                      <td className="p-3 flex items-center gap-2">
                        <Button size="sm" variant="ghost" title={user.isBanned ? "Unban" : "Ban"}
                          onClick={() => update.mutate({ id: user.id!, data: { isBanned: !user.isBanned } })}>
                          {user.isBanned ? <ShieldCheck className="w-4 h-4 text-green-500" /> : <Ban className="w-4 h-4 text-destructive" />}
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
    </div>
  );
}
