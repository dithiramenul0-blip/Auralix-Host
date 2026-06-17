import React from "react";
import { useListNodes } from "@workspace/api-client-react";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";

export default function NodesPage() {
  const { data: nodes, isLoading } = useListNodes();

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Infrastructure</h1>
          <p className="text-muted-foreground mt-1">Manage physical hardware.</p>
        </div>
      </div>

      <Card className="border-border bg-card">
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="border-border hover:bg-transparent">
                <TableHead>Node</TableHead>
                <TableHead>Location</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Memory</TableHead>
                <TableHead>Storage</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
                    Scanning network...
                  </TableCell>
                </TableRow>
              ) : nodes?.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
                    No active nodes.
                  </TableCell>
                </TableRow>
              ) : (
                nodes?.map((node) => (
                  <TableRow key={node.id} className="border-border">
                    <TableCell className="font-medium">{node.name}</TableCell>
                    <TableCell className="text-muted-foreground">{node.location}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className="bg-primary/10 text-primary border-primary/20">
                        {node.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-sm">
                      <div className="w-32 bg-muted rounded-full h-1.5 overflow-hidden mb-1">
                        <div className="bg-primary h-1.5" style={{ width: `${(node.usedRamMb / node.totalRamMb) * 100}%` }} />
                      </div>
                      <span className="text-xs text-muted-foreground">{node.usedRamMb}/{node.totalRamMb} MB</span>
                    </TableCell>
                    <TableCell className="text-sm">
                      <div className="w-32 bg-muted rounded-full h-1.5 overflow-hidden mb-1">
                        <div className="bg-primary h-1.5" style={{ width: `${(node.usedDiskMb / node.totalDiskMb) * 100}%` }} />
                      </div>
                      <span className="text-xs text-muted-foreground">{node.usedDiskMb}/{node.totalDiskMb} MB</span>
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
