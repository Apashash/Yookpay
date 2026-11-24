import { Switch, Route, Router as WouterRouter, Redirect } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider, useAuth } from "@/lib/auth";
import { DashboardLayout } from "@/components/layout/dashboard-layout";
import { ThemeProvider } from "@/components/theme-provider";

import Login from "@/pages/login";
import Register from "@/pages/register";
import Dashboard from "@/pages/dashboard";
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
import AdminProviderConfig from "@/pages/admin/provider-config";
import AdminPixPayConfig from "@/pages/admin/pixpay-config";
import AdminTransactions from "@/pages/admin/transactions";
import AdminTransactionDetail from "@/pages/admin/transaction-detail";
import AdminExchanges from "@/pages/admin/exchanges";
import AdminFees, { AdminFeeOperatorEditor } from "@/pages/admin/global-fees";
import AdminSupportLinks from "@/pages/admin/support-links";
import AdminEnvCheck from "@/pages/admin/env-check";
import AdminRecovery from "@/pages/admin-recovery";
import Landing from "@/pages/landing";
import Docs from "@/pages/docs";
import Health from "@/pages/health";
import YookLink from "@/pages/yooklink";
import YookLinkDetail from "@/pages/yooklink-detail";
import Pay from "@/pages/pay";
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
  if (user.role !== "ADMIN") return <Redirect to="/dashboard" />;
  
  return (
    <DashboardLayout>
      <Component />
    </DashboardLayout>
  );
}

function Router() {
  return (
    <Switch>
      <Route path="/" component={Landing} />
      <Route path="/health" component={Health} />
      <Route path="/login" component={Login} />
      <Route path="/register" component={Register} />
      <Route path="/admin-recovery" component={() => <ProtectedRoute component={AdminRecovery} />} />
      
      {/* Protected Routes */}
      <Route path="/dashboard" component={() => <ProtectedRoute component={Dashboard} />} />
      <Route path="/wallets/:id" component={() => <ProtectedRoute component={WalletDetail} />} />
      <Route path="/deposit" component={() => <ProtectedRoute component={Deposit} />} />
      <Route path="/withdraw" component={() => <ProtectedRoute component={Withdraw} />} />
      <Route path="/transfer" component={() => <ProtectedRoute component={Transfer} />} />
      <Route path="/transactions" component={() => <ProtectedRoute component={Transactions} />} />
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
      <Route path="/admin/provider-config" component={() => <AdminRoute component={AdminProviderConfig} />} />
      <Route path="/admin/pixpay-config" component={() => <AdminRoute component={AdminPixPayConfig} />} />
      <Route path="/admin/transactions" component={() => <AdminRoute component={AdminTransactions} />} />
      <Route path="/admin/transactions/:id" component={() => <AdminRoute component={AdminTransactionDetail} />} />
      <Route path="/admin/exchanges"        component={() => <AdminRoute component={AdminExchanges} />} />
      <Route path="/admin/fees/:country/:operator" component={() => <AdminRoute component={AdminFeeOperatorEditor} />} />
      <Route path="/admin/fees"             component={() => <AdminRoute component={AdminFees} />} />
      <Route path="/admin/support-links"   component={() => <AdminRoute component={AdminSupportLinks} />} />
      <Route path="/admin/env-check"        component={() => <AdminRoute component={AdminEnvCheck} />} />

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
              <Router />
            </AuthProvider>
          </WouterRouter>
          <Toaster />
        </TooltipProvider>
      </QueryClientProvider>
    </ThemeProvider>
  );
}

export default App;
