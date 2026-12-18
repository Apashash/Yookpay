import {
  Component,
  lazy,
  Suspense,
  useEffect,
  useRef,
  useState,
  type ErrorInfo,
  type ReactNode,
} from "react";
import { Switch, Route, Router as WouterRouter, Redirect, useLocation } from "wouter";
import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import {
  ADMIN_PANEL_ACCESS_TOKEN_HEADER,
  customFetch,
  getAdminPanelAccessToken,
  setAdminPanelAccessToken,
} from "@workspace/api-client-react";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider, useAuth } from "@/lib/auth";
import { DashboardLayout } from "@/components/layout/dashboard-layout";
import { AdminActionPinPrompt } from "@/components/admin/admin-action-pin-prompt";
import { AdminPanelPinPrompt } from "@/components/admin/admin-panel-pin-prompt";
import { ThemeProvider } from "@/components/theme-provider";
import { LanguageProvider } from "@/components/language-provider";
import { DocumentTranslator } from "@/components/document-translator";
import { Button } from "@/components/ui/button";
import { shouldShowMaintenancePage } from "@/lib/maintenance-navigation";
import {
  ADMIN_USER_PORTAL_SESSION_KEY,
  getAppSurface,
  getDomainRedirect,
  getSurfaceUrl,
  YOOKPAY_DOCS_URL,
} from "@/lib/domains";

import Landing from "@/pages/landing";
import Health from "@/pages/health";
import Maintenance from "@/pages/maintenance";
import NotFound from "@/pages/not-found";

const queryClient = new QueryClient();

type RoutePage = React.ComponentType<any>;

function lazyPage(load: () => Promise<{ default: RoutePage }>): RoutePage {
  const Page = lazy(load);
  return function DeferredPage(props) {
    return <Page {...props} />;
  };
}

const Login = lazyPage(() => import("@/pages/login"));
const Register = lazyPage(() => import("@/pages/register"));
const ForgotPassword = lazyPage(() => import("@/pages/forgot-password"));
const ResetPassword = lazyPage(() => import("@/pages/reset-password"));
const ResetPasswordNew = lazyPage(() => import("@/pages/reset-password-new"));
const Dashboard = lazyPage(() => import("@/pages/dashboard"));
const Wallets = lazyPage(() => import("@/pages/wallets"));
const WalletDetail = lazyPage(() => import("@/pages/wallet-detail"));
const Deposit = lazyPage(() => import("@/pages/deposit"));
const Withdraw = lazyPage(() => import("@/pages/withdraw"));
const Transfer = lazyPage(() => import("@/pages/transfer"));
const Transactions = lazyPage(() => import("@/pages/transactions"));
const Settings = lazyPage(() => import("@/pages/settings"));
const Services = lazyPage(() => import("@/pages/services"));
const ApiKeys = lazyPage(() => import("@/pages/api-keys"));
const ApiKeyDetail = lazyPage(() => import("@/pages/api-key-detail"));
const Kyc = lazyPage(() => import("@/pages/kyc"));
const AdminDashboard = lazyPage(() => import("@/pages/admin/index"));
const AdminUsers = lazyPage(() => import("@/pages/admin/users"));
const AdminUserDetail = lazyPage(() => import("@/pages/admin/user-detail"));
const AdminKycQueue = lazyPage(() => import("@/pages/admin/kyc-queue"));
const AdminKycDetail = lazyPage(() => import("@/pages/admin/kyc-detail"));
const AdminTransactions = lazyPage(() => import("@/pages/admin/transactions"));
const AdminManualWithdrawals = lazyPage(() => import("@/pages/admin/manual-withdrawals"));
const AdminTransactionDetail = lazyPage(() => import("@/pages/admin/transaction-detail"));
const AdminFees = lazyPage(() => import("@/pages/admin/global-fees"));
const AdminFeeOperatorEditor = lazyPage(async () => {
  const page = await import("@/pages/admin/global-fees");
  return { default: page.AdminFeeOperatorEditor };
});
const AdminSupportLinks = lazyPage(() => import("@/pages/admin/support-links"));
const AdminSettings = lazyPage(() => import("@/pages/admin/settings"));
const AdminRecovery = lazyPage(() => import("@/pages/admin-recovery"));
const LazyNotificationsPage = lazyPage(async () => {
  const page = await import("@/pages/notifications");
  return { default: page.NotificationsPage };
});
const Docs = lazyPage(() => import("@/pages/docs"));
const Legal = lazyPage(() => import("@/pages/legal"));
const YookLink = lazyPage(() => import("@/pages/yooklink"));
const YookLinkDetail = lazyPage(() => import("@/pages/yooklink-detail"));
const Pay = lazyPage(() => import("@/pages/pay"));

function RouteLoading() {
  return (
    <div
      className="flex min-h-[40vh] items-center justify-center bg-background text-muted-foreground"
      role="status"
      aria-live="polite"
    >
      <span
        className="mr-3 h-4 w-4 animate-spin rounded-full border-2 border-current border-t-primary"
        aria-hidden="true"
      />
      Chargement…
    </div>
  );
}

class RouteErrorBoundary extends Component<
  { children: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("Page route failed to render", error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          className="flex min-h-[60vh] flex-col items-center justify-center gap-4 px-6 text-center"
          role="alert"
          data-testid="route-load-error"
        >
          <p className="text-sm text-muted-foreground">
            Cette page n’a pas pu charger. Actualisez pour réessayer.
          </p>
          <Button
            onClick={() => window.location.reload()}
            data-testid="button-reload-route"
          >
            Actualiser
          </Button>
        </div>
      );
    }

    return this.props.children;
  }
}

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
      <Suspense fallback={<RouteLoading />}>
        <Component />
      </Suspense>
    </DashboardLayout>
  );
}

function AdminRoute({ component: Component }: { component: React.ComponentType }) {
  const { user, isLoading } = useAuth();
  const role = (user as typeof user & { role?: string } | null)?.role;
  const [checkAttempt, setCheckAttempt] = useState(0);
  const [accessState, setAccessState] = useState<"checking" | "ready" | "failed">("checking");
  const [accessError, setAccessError] = useState("");

  useEffect(() => {
    if (isLoading || !user || role !== "ADMIN") return;

    let cancelled = false;
    setAccessState("checking");
    setAccessError("");
    customFetch<{ access: boolean }>("/api/admin/panel-access/check")
      .then(() => {
        if (!cancelled) setAccessState("ready");
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setAccessError(
          error instanceof Error
            ? error.message
            : "Impossible de vérifier l’accès au panneau administrateur.",
        );
        setAccessState("failed");
      });

    return () => {
      cancelled = true;
    };
  }, [checkAttempt, isLoading, role, user?.id]);

  if (isLoading) {
    return <div className="min-h-screen bg-background flex items-center justify-center">Loading...</div>;
  }
  
  if (!user) return <Redirect to="/login" />;
  if (role !== "ADMIN") return <Redirect to="/dashboard" />;

  if (accessState !== "ready") {
    return (
      <main
        className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background px-6 text-center"
        role="status"
        aria-live="polite"
        data-testid="admin-panel-access-gate"
      >
        <p className="text-sm text-muted-foreground">
          {accessState === "checking"
            ? "Vérification de l’accès administrateur…"
            : accessError || "Accès annulé."}
        </p>
        {accessState === "failed" ? (
          <Button
            type="button"
            variant="outline"
            onClick={() => setCheckAttempt((attempt) => attempt + 1)}
            data-testid="button-retry-admin-panel-access"
          >
            Réessayer
          </Button>
        ) : null}
      </main>
    );
  }
  
  return (
    <DashboardLayout>
      <Suspense fallback={<RouteLoading />}>
        <Component />
      </Suspense>
    </DashboardLayout>
  );
}

function AdminPanelAccessScope({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  const wasInAdminPanel = useRef(location.startsWith("/admin"));

  useEffect(() => {
    const isInAdminPanel = location.startsWith("/admin");
    const shouldRevoke = wasInAdminPanel.current && !isInAdminPanel;
    wasInAdminPanel.current = isInAdminPanel;
    if (!shouldRevoke) return;

    const accessToken = getAdminPanelAccessToken();
    if (!accessToken) return;

    setAdminPanelAccessToken(null);
    void customFetch("/api/admin/access-pin/revoke", {
      method: "POST",
      headers: { [ADMIN_PANEL_ACCESS_TOKEN_HEADER]: accessToken },
      body: "{}",
    }).catch(() => undefined);
  }, [location]);

  return <>{children}</>;
}

function UserNotificationsPage() {
  return <LazyNotificationsPage isAdmin={false} />;
}

function AdminNotificationsPage() {
  return <LazyNotificationsPage isAdmin />;
}

interface MaintenanceStatus {
  enabled: boolean;
  message: string | null;
}

function MaintenanceGate({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const role = (user as (typeof user & { role?: string }) | null)?.role;
  const [location, setLocation] = useLocation();
  const surface = getAppSurface(window.location.hostname);
  const redirectsToAnotherSurface = Boolean(
    getDomainRedirect(surface, window.location.pathname, role),
  );
  const { data } = useQuery<MaintenanceStatus>({
    queryKey: ["maintenance-status"],
    queryFn: () => customFetch<MaintenanceStatus>("/api/maintenance/status"),
    refetchInterval: 10_000,
    refetchOnWindowFocus: true,
    staleTime: 0,
  });
  const showMaintenance = Boolean(
    data?.enabled &&
      shouldShowMaintenancePage(surface, location, role, redirectsToAnotherSurface),
  );

  useEffect(() => {
    if (data?.enabled) {
      if (showMaintenance && user && role !== "ADMIN") {
        window.dispatchEvent(new CustomEvent("yookpay:maintenance"));
      } else if (showMaintenance && !user && location !== "/maintenance") {
        setLocation("/maintenance");
      } else if (surface === "admin" && role === "ADMIN" && location === "/maintenance") {
        setLocation("/admin");
      }
      return;
    }

    if (data && !data.enabled && location === "/maintenance") {
      setLocation(
        surface === "public" || surface === "pay"
          ? "/"
          : role === "ADMIN"
            ? "/admin"
            : user
              ? "/dashboard"
              : "/login",
      );
    }
  }, [data, user, role, location, setLocation, showMaintenance, surface]);

  if (showMaintenance) {
    return <Maintenance />;
  }

  return <>{children}</>;
}

function DomainRedirect({
  target,
  path,
}: {
  target: "public" | "pay" | "user" | "admin";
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

function DocsRedirect() {
  useEffect(() => {
    window.location.replace(
      `${YOOKPAY_DOCS_URL}${window.location.search}${window.location.hash}`,
    );
  }, []);

  return (
    <div className="min-h-screen flex items-center justify-center bg-background text-muted-foreground">
      Redirection vers la documentation développeur…
    </div>
  );
}

function DeveloperDocsRoute() {
  return getAppSurface(window.location.hostname) === "development"
    ? <Docs />
    : <DocsRedirect />;
}

function HostDomainPolicy({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const { user, isLoading } = useAuth();
  const surface = getAppSurface(window.location.hostname);
  const pathname = window.location.pathname;
  const role = (user as (typeof user & { role?: string }) | null)?.role;
  const adminUserPortalRequested =
    surface === "user" &&
    role === "ADMIN" &&
    new URLSearchParams(window.location.search).get("portal") === "user";
  let adminUserPortalSelected = false;
  if (surface === "user" && role === "ADMIN" && user?.id != null) {
    try {
      adminUserPortalSelected =
        window.sessionStorage.getItem(ADMIN_USER_PORTAL_SESSION_KEY) === String(user.id);
    } catch {
      adminUserPortalSelected = false;
    }
  }

  useEffect(() => {
    if (!adminUserPortalRequested || user?.id == null) return;
    try {
      window.sessionStorage.setItem(ADMIN_USER_PORTAL_SESSION_KEY, String(user.id));
    } catch {
      // The explicit URL flag still allows this initial navigation.
    }
  }, [adminUserPortalRequested, user?.id]);

  const redirect = getDomainRedirect(
    surface,
    pathname,
    role,
    adminUserPortalRequested || adminUserPortalSelected,
  );

  if (redirect) {
    return <DomainRedirect target={redirect.target} path={redirect.path} />;
  }

  if (location === "/" && surface !== "public" && surface !== "development") {
    if (isLoading) {
      return <div className="min-h-screen bg-background flex items-center justify-center">Loading...</div>;
    }

    if (surface === "admin" && user && role !== "ADMIN") {
      return <DomainRedirect target="user" path="/login" />;
    }

    return <Redirect to={surface === "admin" ? (user ? "/admin" : "/login") : (user ? "/dashboard" : "/login")} />;
  }

  return <>{children}</>;
}

function Router() {
  const [location] = useLocation();
  const surface = getAppSurface(window.location.hostname);
  const isAdminRoute = location.startsWith("/admin") || location === "/admin-recovery";
  const isPublicRoute =
    location === "/" ||
    location === "/docs" ||
    location === "/legal" ||
    location === "/health" ||
    location === "/maintenance" ||
    location.startsWith("/pay/");
  const useUserScale =
    (surface === "user" || surface === "development") &&
    !isAdminRoute &&
    !isPublicRoute;

  const routes = (
    <Switch>
      <Route
        path="/"
        component={() =>
          window.location.hostname.toLowerCase() === "docs.yookpay.com"
            ? <Docs />
            : <Landing />
        }
      />
      <Route path="/health" component={Health} />
      <Route path="/maintenance" component={Maintenance} />
      <Route path="/login" component={Login} />
      <Route path="/register" component={Register} />
      <Route path="/forgot-password" component={ForgotPassword} />
      <Route path="/reset-password" component={ResetPassword} />
      <Route path="/reset-password/new-password" component={ResetPasswordNew} />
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
      <Route path="/docs" component={DeveloperDocsRoute} />
      <Route path="/legal" component={Legal} />
      <Route path="/pay/:token" component={Pay} />
      
      {/* Admin Routes */}
      <Route path="/admin"            component={() => <AdminRoute component={AdminDashboard} />} />
      <Route path="/admin/users"      component={() => <AdminRoute component={AdminUsers} />} />
      <Route path="/admin/users/:id"  component={() => <AdminRoute component={AdminUserDetail} />} />
      <Route path="/admin/kyc/:userId" component={() => <AdminRoute component={AdminKycDetail} />} />
      <Route path="/admin/kyc"        component={() => <AdminRoute component={AdminKycQueue} />} />
      <Route path="/admin/provider-config" component={() => <Redirect to="/admin/fees" />} />
      <Route path="/admin/pixpay-config" component={() => <Redirect to="/admin/fees" />} />
      <Route path="/admin/transactions" component={() => <AdminRoute component={AdminTransactions} />} />
      <Route path="/admin/manual-withdrawals" component={() => <AdminRoute component={AdminManualWithdrawals} />} />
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

  return useUserScale ? <div className="yp-user-surface">{routes}</div> : routes;
}

function App() {
  return (
    <ThemeProvider>
      <LanguageProvider>
        <DocumentTranslator />
        <QueryClientProvider client={queryClient}>
          <TooltipProvider>
            <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
              <AuthProvider>
                <AdminActionPinPrompt />
                <AdminPanelPinPrompt />
                <AdminPanelAccessScope>
                  <MaintenanceGate>
                    <HostDomainPolicy>
                      <RouteErrorBoundary>
                        <Suspense fallback={<RouteLoading />}>
                          <Router />
                        </Suspense>
                      </RouteErrorBoundary>
                    </HostDomainPolicy>
                  </MaintenanceGate>
                </AdminPanelAccessScope>
              </AuthProvider>
            </WouterRouter>
            <Toaster />
          </TooltipProvider>
        </QueryClientProvider>
      </LanguageProvider>
    </ThemeProvider>
  );
}

export default App;
