import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";

import SidebarLayout from "@/components/layout/sidebar-layout";
import DashboardPage from "@/pages/dashboard";
import VPSPage from "@/pages/vps";
import ServersPage from "@/pages/servers";
import NodesPage from "@/pages/nodes";
import UsersPage from "@/pages/users";
import TicketsPage from "@/pages/tickets";
import BillingPage from "@/pages/billing";
import BackupsPage from "@/pages/backups";
import MonitoringPage from "@/pages/monitoring";
import NetworksPage from "@/pages/networks";
import AllocationsPage from "@/pages/allocations";
import AuditPage from "@/pages/audit";

const queryClient = new QueryClient();

function Router() {
  return (
    <SidebarLayout>
      <Switch>
        <Route path="/" component={DashboardPage} />
        <Route path="/vps" component={VPSPage} />
        <Route path="/servers" component={ServersPage} />
        <Route path="/nodes" component={NodesPage} />
        <Route path="/users" component={UsersPage} />
        <Route path="/tickets" component={TicketsPage} />
        <Route path="/billing" component={BillingPage} />
        <Route path="/backups" component={BackupsPage} />
        <Route path="/monitoring" component={MonitoringPage} />
        <Route path="/networks" component={NetworksPage} />
        <Route path="/firewalls" component={NetworksPage} />
        <Route path="/allocations" component={AllocationsPage} />
        <Route path="/eggs" component={AllocationsPage} />
        <Route path="/audit" component={AuditPage} />
        <Route component={NotFound} />
      </Switch>
    </SidebarLayout>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <Router />
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
