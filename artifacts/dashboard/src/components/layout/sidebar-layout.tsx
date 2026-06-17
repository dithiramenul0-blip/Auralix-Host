import React from "react";
import { Link, useLocation } from "wouter";
import { cn } from "@/lib/utils";
import {
  LayoutDashboard,
  Server,
  HardDrive,
  Network,
  Users,
  Ticket,
  CreditCard,
  Archive,
  Shield,
  Activity,
  Box,
  FileText,
  Terminal,
  Database
} from "lucide-react";

interface SidebarLayoutProps {
  children: React.ReactNode;
}

export default function SidebarLayout({ children }: SidebarLayoutProps) {
  const [location] = useLocation();

  const navItems = [
    { href: "/", label: "Command Center", icon: LayoutDashboard },
    { href: "/vps", label: "Virtual Servers", icon: HardDrive },
    { href: "/servers", label: "Game Servers", icon: Server },
    { href: "/nodes", label: "Infrastructure", icon: Network },
    { href: "/allocations", label: "Allocations", icon: Database },
    { href: "/users", label: "Personnel", icon: Users },
    { href: "/tickets", label: "Support", icon: Ticket },
    { href: "/billing", label: "Revenue", icon: CreditCard },
    { href: "/backups", label: "Archives", icon: Archive },
    { href: "/networks", label: "Networks", icon: Network },
    { href: "/firewalls", label: "Firewalls", icon: Shield },
    { href: "/monitoring", label: "Telemetry", icon: Activity },
    { href: "/eggs", label: "Eggs", icon: Box },
    { href: "/audit", label: "Audit Logs", icon: Terminal },
  ];

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      <aside className="w-64 flex-shrink-0 border-r border-border bg-card flex flex-col">
        <div className="h-16 flex items-center px-6 border-b border-border">
          <div className="flex items-center gap-2 text-primary font-bold text-xl tracking-wider">
            <Shield className="w-6 h-6" />
            AURALIX
          </div>
        </div>
        <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-1">
          <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2 px-3">
            Systems
          </div>
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = location === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-3 px-3 py-2 text-sm rounded-md transition-colors",
                  isActive
                    ? "bg-primary/20 text-primary-foreground font-medium border border-primary/30 shadow-[0_0_10px_rgba(200,0,0,0.1)]"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                )}
              >
                <Icon className={cn("w-4 h-4", isActive ? "text-primary" : "opacity-70")} />
                {item.label}
              </Link>
            );
          })}
        </nav>
      </aside>
      <main className="flex-1 overflow-y-auto bg-background p-8">
        {children}
      </main>
    </div>
  );
}
