import React from "react";
import { useGetStatsOverview, useGetResourceUsage, useGetCommandStats } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Server, Users, HardDrive, AlertTriangle, Activity, Command } from "lucide-react";

export default function DashboardPage() {
  const { data: stats, isLoading: statsLoading } = useGetStatsOverview();
  const { data: resources, isLoading: resourcesLoading } = useGetResourceUsage();
  
  if (statsLoading || resourcesLoading) {
    return <div className="text-muted-foreground">Initializing Telemetry...</div>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Command Center</h1>
        <p className="text-muted-foreground mt-1">Platform overview and real-time telemetry.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard 
          title="Active Instances" 
          value={stats?.totalVPS || 0} 
          subtitle={`${stats?.vpsOnline || 0} online`}
          icon={<HardDrive className="w-4 h-4 text-primary" />} 
        />
        <StatCard 
          title="Game Servers" 
          value={stats?.totalServers || 0} 
          subtitle={`${stats?.serversOnline || 0} online`}
          icon={<Server className="w-4 h-4 text-primary" />} 
        />
        <StatCard 
          title="Total Personnel" 
          value={stats?.totalUsers || 0} 
          icon={<Users className="w-4 h-4 text-primary" />} 
        />
        <StatCard 
          title="Active Alerts" 
          value={stats?.totalAlerts || 0} 
          icon={<AlertTriangle className="w-4 h-4 text-destructive" />} 
          critical={stats?.totalAlerts ? stats.totalAlerts > 0 : false}
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card className="border-border bg-card">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Activity className="w-5 h-5 text-primary" />
              Resource Utilization
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <ResourceBar 
              label="Global Memory" 
              used={resources?.usedRamMb || 0} 
              total={resources?.totalRamMb || 1} 
              unit="MB"
            />
            <ResourceBar 
              label="Global Storage" 
              used={resources?.usedDiskMb || 0} 
              total={resources?.totalDiskMb || 1} 
              unit="MB"
            />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function StatCard({ title, value, subtitle, icon, critical = false }: any) {
  return (
    <Card className={`border-border bg-card ${critical ? 'border-destructive shadow-[0_0_15px_rgba(255,0,0,0.2)]' : ''}`}>
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">{title}</CardTitle>
        {icon}
      </CardHeader>
      <CardContent>
        <div className={`text-3xl font-bold ${critical ? 'text-destructive' : 'text-foreground'}`}>{value}</div>
        {subtitle && <p className="text-xs text-muted-foreground mt-1">{subtitle}</p>}
      </CardContent>
    </Card>
  );
}

function ResourceBar({ label, used, total, unit }: any) {
  const percentage = Math.min(100, Math.round((used / total) * 100)) || 0;
  return (
    <div>
      <div className="flex justify-between mb-1 text-sm">
        <span className="text-muted-foreground">{label}</span>
        <span className="font-mono text-primary">{percentage}%</span>
      </div>
      <div className="w-full bg-muted rounded-full h-2 overflow-hidden border border-border">
        <div 
          className="bg-primary h-2 transition-all duration-500 ease-in-out" 
          style={{ width: `${percentage}%` }}
        />
      </div>
      <div className="text-right text-xs text-muted-foreground mt-1">
        {used} / {total} {unit}
      </div>
    </div>
  );
}
