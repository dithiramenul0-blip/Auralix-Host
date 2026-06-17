import React from "react";
import { useListVPS } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export default function VPSPage() {
  const { data: vpsList, isLoading } = useListVPS();

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Virtual Servers</h1>
          <p className="text-muted-foreground mt-1">Manage VPS instances.</p>
        </div>
        <Button>Deploy Instance</Button>
      </div>

      <Card className="border-border bg-card">
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="border-border hover:bg-transparent">
                <TableHead>ID</TableHead>
                <TableHead>Name</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Resources</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                    Initializing telemetry...
                  </TableCell>
                </TableRow>
              ) : vpsList?.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                    No instances deployed.
                  </TableCell>
                </TableRow>
              ) : (
                vpsList?.map((vps) => (
                  <TableRow key={vps.id} className="border-border">
                    <TableCell className="font-mono text-xs">{vps.id}</TableCell>
                    <TableCell className="font-medium">{vps.name}</TableCell>
                    <TableCell>{vps.type}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className="bg-primary/10 text-primary border-primary/20">
                        {vps.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {vps.cpuCores} vCPU / {vps.ramMb} MB RAM / {vps.diskMb} MB Disk
                    </TableCell>
                    <TableCell className="text-right">
                      <Button variant="ghost" size="sm">Manage</Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
