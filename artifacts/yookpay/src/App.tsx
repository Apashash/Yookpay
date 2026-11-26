import { useEffect } from "react";
import { Switch, Route, Router as WouterRouter, Redirect, useLocation } from "wouter";
import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import { customFetch } from "@workspace/api-client-react";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider, useAuth } from "@/lib/auth";
import { DashboardLayout } from "@/components/layout/dashboard-layout";
import { ThemeProvider } from "@/components/theme-provider";
import { getAppSurface, getDomainRedirect, getSurfaceUrl } from "@/lib/domains";

import Login from "@/pages/login";
import Register from "@/pages/register";
import Dashboard from "@/pages/dashboard";
import Wallets from "@/pages/wallets";
import WalletDetail from "@/pages/wallet-detail";
import Deposit from "@/pages/deposit";
import Withdraw from "@/pages/withdraw";
import Transfer from "@/pages/transfer";
import Transactions from "@/pages/transactions";
import Settings from "@/pages/settings";
import Services from "@/pages/services";
import ApiKeys from "@/pages/api-keys";
import ApiKeyDetail from "@/pages/api-key-detail";
import Kyc from "@/pages/kyc";
import AdminDashboard from "@/pages/admin/index";
import AdminUsers from "@/pages/admin/users";
import AdminUserDetail from "@/pages/admin/user-detail";
import AdminKycQueue from "@/pages/admin/kyc-queue";
import AdminTransactions from "@/pages/admin/transactions";
import AdminTransactionDetail from "@/pages/admin/transaction-detail";
import AdminFees, { AdminFeeOperatorEditor } from "@/pages/admin/global-fees";
import AdminSupportLinks from "@/pages/admin/support-links";
import AdminSettings from "@/pages/admin/settings";
import AdminRecovery from "@/pages/admin-recovery";
import { NotificationsPage } from "@/pages/notifications";
import Landing from "@/pages/landing";
import Docs from "@/pages/docs";
import Health from "@/pages/health";
import YookLink from "@/pages/yooklink";
import YookLinkDetail from "@/pages/yooklink-detail";
import Pay from "@/pages/pay";
import Maintenance from "@/pages/maintenance";
import NotFound from "@/pages/not-found";

const queryClient = new QueryClient();

function ProtectedRoute({ component: Component }: { component: React.ComponentType }) {
  const { user, isLoading } = useAuth();
  
  if (isLoading) {
    return <div className="min-h-screen bg-background flex items-center justify-center">Loading...</div>;
  }
  
  if (!user) {
    return <Redirect to="/login" />;
  }
  
  return (
    <DashboardLayout>
      <Component />
    </DashboardLayout>
  );
}

function AdminRoute({ component: Component }: { component: React.ComponentType }) {
  const { user, isLoading } = useAuth();
  
  if (isLoading) {
    return <div className="min-h-screen bg-background flex items-center justify-center">Loading...</div>;
  }
  
  if (!user) return <Redirect to="/login" />;
  if ((user as typeof user & { role?: string }).role !== "ADMIN") return <Redirect to="/dashboard" />;
  
  return (
    <DashboardLayout>
      <Component />
    </DashboardLayout>
  );
}

function UserNotificationsPage() {
  return <NotificationsPage isAdmin={false} />;
}

function AdminNotificationsPage() {
  return <NotificationsPage isAdmin />;
}

interface MaintenanceStatus {
  enabled: boolean;
  message: string | null;
}

function MaintenanceGate({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const role = (user as (typeof user & { role?: string }) | null)?.role;
  const [location, setLocation] = useLocation();
  const { data } = useQuery<MaintenanceStatus>({
    queryKey: ["maintenance-status"],
    queryFn: () => customFetch<MaintenanceStatus>("/api/maintenance/status"),
    refetchInterval: 10_000,
    refetchOnWindowFocus: true,
    staleTime: 0,
  });

  useEffect(() => {
    if (data?.enabled) {
      if (user && role !== "ADMIN") {
        window.dispatchEvent(new CustomEvent("yookpay:maintenance"));
      } else if (role === "ADMIN" && location === "/maintenance") {
        setLocation("/admin");
      } else if (
        !user &&
        location !== "/maintenance" &&
        location !== "/login"
      ) {
        setLocation("/maintenance");
      }
      return;
    }

    if (data && !data.enabled && location === "/maintenance") {
      const surface = getAppSurface(window.location.hostname);
      setLocation(
        surface === "public"
          ? "/"
          : role === "ADMIN"
            ? "/admin"
            : user
              ? "/dashboard"
              : "/login",
      );
    }
  }, [data, user, role, location, setLocation]);

  if (data?.enabled && role !== "ADMIN" && location !== "/login") {
    return <Maintenance />;
  }

  return <>{children}</>;
}

function DomainRedirect({
  target,
  path,
}: {
  target: "public" | "user" | "admin";
  path: string;
}) {
  useEffect(() => {
    const destination = getSurfaceUrl(
      target,
      `${path}${window.location.search}${window.location.hash}`,
      window.location.hostname,
      window.location.origin,
    );
    window.location.replace(destination);
  }, [target, path]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-background text-muted-foreground">
      Redirection vers l’espace demandé…
    </div>
  );
}

function HostDomainPolicy({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const { user, isLoading } = useAuth();
  const surface = getAppSurface(window.location.hostname);
  const pathname = window.location.pathname;
  const redirect = getDomainRedirect(surface, pathname);

  if (redirect) {
    return <DomainRedirect target={redirect.target} path={redirect.path} />;
  }

  if (location === "/" && surface !== "public" && surface !== "development") {
    if (isLoading) {
      return <div className="min-h-screen bg-background flex items-center justify-center">Loading...</div>;
    }

    const role = (user as (typeof user & { role?: string }) | null)?.role;
    if (surface === "admin" && user && role !== "ADMIN") {
      return <DomainRedirect target="user" path="/login" />;
    }

    return <Redirect to={surface === "admin" ? (user ? "/admin" : "/login") : (user ? "/dashboard" : "/login")} />;
  }

  return <>{children}</>;
}

function Router() {
  return (
    <Switch>
      <Route path="/" component={Landing} />
      <Route path="/health" component={Health} />
      <Route path="/maintenance" component={Maintenance} />
      <Route path="/login" component={Login} />
      <Route path="/register" component={Register} />
      <Route path="/admin-recovery" component={() => <ProtectedRoute component={AdminRecovery} />} />
      
      {/* Protected Routes */}
      <Route path="/dashboard" component={() => <ProtectedRoute component={Dashboard} />} />
      <Route path="/wallets" component={() => <ProtectedRoute component={Wallets} />} />
      <Route path="/wallets/:id" component={() => <ProtectedRoute component={WalletDetail} />} />
      <Route path="/deposit" component={() => <ProtectedRoute component={Deposit} />} />
      <Route path="/withdraw" component={() => <ProtectedRoute component={Withdraw} />} />
      <Route path="/transfer" component={() => <ProtectedRoute component={Transfer} />} />
      <Route path="/transactions" component={() => <ProtectedRoute component={Transactions} />} />
      <Route path="/notifications" component={() => <ProtectedRoute component={UserNotificationsPage} />} />
      <Route path="/settings"  component={() => <ProtectedRoute component={Settings} />} />
      <Route path="/services"  component={() => <ProtectedRoute component={Services} />} />
      <Route path="/api-keys"  component={() => <ProtectedRoute component={ApiKeys} />} />
      <Route path="/api-keys/:id" component={() => <ProtectedRoute component={ApiKeyDetail} />} />
      <Route path="/kyc"              component={() => <ProtectedRoute component={Kyc} />} />
      <Route path="/yooklink"         component={() => <ProtectedRoute component={YookLink} />} />
      <Route path="/yooklink/:id"     component={() => <ProtectedRoute component={YookLinkDetail} />} />

      {/* Public pages do not require authentication. */}
      <Route path="/docs" component={Docs} />
      <Route path="/pay/:token" component={Pay} />
      
      {/* Admin Routes */}
      <Route path="/admin"            component={() => <AdminRoute component={AdminDashboard} />} />
      <Route path="/admin/users"      component={() => <AdminRoute component={AdminUsers} />} />
      <Route path="/admin/users/:id"  component={() => <AdminRoute component={AdminUserDetail} />} />
      <Route path="/admin/kyc"        component={() => <AdminRoute component={AdminKycQueue} />} />
      <Route path="/admin/provider-config" component={() => <Redirect to="/admin/fees" />} />
      <Route path="/admin/pixpay-config" component={() => <Redirect to="/admin/fees" />} />
      <Route path="/admin/transactions" component={() => <AdminRoute component={AdminTransactions} />} />
      <Route path="/admin/notifications" component={() => <AdminRoute component={AdminNotificationsPage} />} />
      <Route path="/admin/transactions/:id" component={() => <AdminRoute component={AdminTransactionDetail} />} />
      <Route path="/admin/exchanges"        component={() => <Redirect to="/admin/fees" />} />
      <Route path="/admin/fees/:country/:operator" component={() => <AdminRoute component={AdminFeeOperatorEditor} />} />
      <Route path="/admin/fees"             component={() => <AdminRoute component={AdminFees} />} />
      <Route path="/admin/support-links"   component={() => <AdminRoute component={AdminSupportLinks} />} />
      <Route path="/admin/settings"        component={() => <AdminRoute component={AdminSettings} />} />
      <Route path="/admin/env-check"        component={() => <Redirect to="/admin" />} />

      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
            <AuthProvider>
              <MaintenanceGate>
                <HostDomainPolicy>
                  <Router />
                </HostDomainPolicy>
              </MaintenanceGate>
            </AuthProvider>
          </WouterRouter>
          <Toaster />
        </TooltipProvider>
      </QueryClientProvider>
    </ThemeProvider>
  );
}

export default App;
