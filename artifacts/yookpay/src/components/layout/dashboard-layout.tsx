import { useState, useEffect, useRef } from "react";
import { Link, useLocation } from "wouter";
import { useAuth } from "@/lib/auth";
import { useQuery } from "@tanstack/react-query";
import { customFetch } from "@workspace/api-client-react";
import {
  Menu,
  X,
  ShieldCheck,
} from "lucide-react";
import {
  HomeIcon as LayoutDashboard,
  DepositIcon as ArrowDownToLine,
  WithdrawIcon as ArrowUpFromLine,
  ExchangeIcon as ArrowRightLeft,
  TransactionsIcon as ListOrdered,
  SignOutIcon as LogOut,
  SettingsIcon as Settings,
  ServicesIcon as Briefcase,
  ApiKeyIcon as KeyRound,
  UsersIcon as Users,
  IdentityIcon as FileCheck,
  HistoryIcon as History,
  MoneyIcon as BadgeDollarSign,
  WalletIcon,
  PaymentLinkIcon as Link2,
  SupportIcon as Headphones,
  VerificationIcon,
  IconTile,
} from "@/components/product-icons";
import { YookPayLogo } from "@/components/yookpay-logo";
import { Button } from "@/components/ui/button";
import { NotificationBell } from "@/components/notification-bell";
import { SupportFloat } from "@/components/support-float";
import { ThemeControls } from "@/components/theme-toggle";
import { useLanguage } from "@/components/language-provider";
import { recordLogoTap, type LogoTapState } from "@/lib/logo-taps";
import { getSurfaceUrl } from "@/lib/domains";

interface DashboardLayoutProps {
  children: React.ReactNode;
}

interface AdminNavigationCounts {
  newUsersCount: number;
  pendingTransactionsCount: number;
  manualWithdrawalsCount: number;
}

export function DashboardLayout({ children }: DashboardLayoutProps) {
  const { t } = useLanguage();
  const { user, logout } = useAuth();
  const [location, navigate] = useLocation();
  const logoTaps = useRef<LogoTapState | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const isAdminPanel = user?.role === "ADMIN" &&
    (location === "/admin" || location.startsWith("/admin/"));

  const isDashboard = location === "/dashboard";
  const isUserSurface = !isAdminPanel;
  const { data: adminNavigationCounts } = useQuery<AdminNavigationCounts>({
    queryKey: ["admin-navigation-counts"],
    queryFn: () => customFetch<AdminNavigationCounts>("/api/admin/navigation-counts"),
    enabled: isAdminPanel,
    refetchInterval: 30_000,
    staleTime: 10_000,
  });
  const { data: kycData } = useQuery<{ profile: { kycStatus: string; kybStatus: string } | null }>({
    queryKey: ["kyc-status-layout"],
    queryFn: () => customFetch("/api/kyc"),
    enabled: isDashboard && !!user,
    staleTime: 30_000,
  });
  const kycApproved = kycData?.profile?.kycStatus === "APPROVED";
  const kybApproved = kycData?.profile?.kybStatus === "APPROVED";

  // Close sidebar on route change
  useEffect(() => {
    setSidebarOpen(false);
    logoTaps.current = null;
  }, [location]);

  useEffect(() => {
    logoTaps.current = null;
  }, [user?.id, user?.role]);

  const handleLogoClick = () => {
    logoTaps.current = recordLogoTap(logoTaps.current, user?.role, performance.now());
    if (logoTaps.current.openPanel) {
      logoTaps.current = null;
      setSidebarOpen(false);
      navigate("/admin");
    }
  };

  // Close sidebar on Escape key
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSidebarOpen(false);
    };
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, []);

  const navItems = [
    { href: "/dashboard",    label: "Dashboard",     translated: t("nav.dashboard"), icon: LayoutDashboard },
    { href: "/deposit",      label: "Dépôt",          translated: t("nav.deposit"), icon: ArrowDownToLine },
    { href: "/withdraw",     label: "Retrait",        translated: t("nav.withdraw"), icon: ArrowUpFromLine },
    { href: "/wallets",      label: "Wallet",         translated: t("nav.wallets"), icon: WalletIcon },
    { href: "/transfer",     label: "Échange",         translated: t("nav.transfer"), icon: ArrowRightLeft },
    { href: "/transactions", label: "Transactions",   translated: t("nav.transactions"), icon: ListOrdered },
    { href: "/yooklink",     label: "YookLink",       translated: t("nav.yooklink"), icon: Link2 },
    { href: "/services",     label: "Mes Services",   translated: t("nav.services"), icon: Briefcase },
    { href: "/api-keys",     label: "Clé API",        translated: t("nav.apiKeys"), icon: KeyRound },
    { href: "/kyc",          label: "KYC / KYB",      translated: t("nav.kyc"), icon: VerificationIcon },
    { href: "/settings",     label: "Paramètres",     translated: t("nav.settings"), icon: Settings },
  ];

  const adminItems = [
    { href: "/admin",               label: "Vue d'ensemble", translated: t("nav.adminOverview"), icon: LayoutDashboard },
    { href: "/admin/users",         label: "Utilisateurs",   translated: t("nav.adminUsers"), icon: Users },
    { href: "/admin/kyc",           label: "File KYC",       translated: t("nav.adminKyc"), icon: FileCheck },
    { href: "/admin/transactions",  label: "Transactions",   translated: t("nav.adminTransactions"), icon: History },
    { href: "/admin/manual-withdrawals", label: "Retrait manuel", translated: "Retrait manuel", icon: ArrowUpFromLine },
    { href: "/admin/fees",          label: "Grille des frais", translated: t("nav.adminFees"), icon: BadgeDollarSign },
    { href: "/admin/support-links", label: "Liens support",    translated: t("nav.adminSupport"), icon: Headphones },
    { href: "/admin/settings",      label: "Paramètres",       translated: t("nav.adminSettings"), icon: Settings },
  ];

  const visibleItems = isAdminPanel ? adminItems : navItems;
  const pageTitle = isAdminPanel
    ? t("nav.adminPanel")
    : navItems.find((item) => item.href === `/${location.split("/")[1]}`)?.translated
      ?? (location.startsWith("/notifications") ? t("nav.notifications") : t("nav.dashboard"));

  return (
    <div className={`flex h-[100dvh] bg-background overflow-hidden ${isAdminPanel ? "yp-admin-surface" : isUserSurface ? "yp-user-surface" : ""}`}>

      {/* Tap the backdrop to close the menu. */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
          data-testid="sidebar-backdrop"
          aria-hidden="true"
        />
      )}

      {/* Sidebar menu */}
      <aside
        className={`
          fixed top-0 left-0 h-full z-40 w-64
          bg-sidebar text-sidebar-foreground border-r border-sidebar-border
          lg:static lg:translate-x-0
          flex flex-col
          transition-transform duration-300 ease-in-out
          ${sidebarOpen ? "translate-x-0" : "-translate-x-full"}
        `}
        data-testid="sidebar"
      >
        {/* Sidebar header */}
        <div className="h-16 flex items-center justify-between px-5 flex-shrink-0">
          {user?.role === "ADMIN" ? (
            <button
              type="button"
              onClick={handleLogoClick}
              aria-label="YookPay"
              className="rounded-xl select-none touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <YookPayLogo size="md" />
            </button>
          ) : (
            <YookPayLogo size="md" />
          )}
          <button
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors"
            aria-label={t("nav.close")}
            data-testid="button-close-sidebar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Navigation links */}
        <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-1">
          <p className="px-3 pb-3 text-xs font-semibold text-muted-foreground uppercase tracking-widest">
            {isAdminPanel ? t("nav.adminSpace") : t("nav.userSpace")}
          </p>
          {visibleItems.map((item) => {
            const isActive =
              location === item.href || (item.href !== "/admin" && location.startsWith(`${item.href}/`));
            const badgeCounts: Record<string, { count: number; label: string; testId: string }> = {
              "/admin/users": {
                count: adminNavigationCounts?.newUsersCount ?? 0,
                label: "nouveaux utilisateurs inscrits dans les dernières 24 heures",
                testId: "badge-new-users-count",
              },
              "/admin/transactions": {
                count: adminNavigationCounts?.pendingTransactionsCount ?? 0,
                label: "transactions en attente",
                testId: "badge-pending-transactions-count",
              },
              "/admin/manual-withdrawals": {
                count: adminNavigationCounts?.manualWithdrawalsCount ?? 0,
                label: "retraits manuels en attente",
                testId: "badge-manual-withdrawals-count",
              },
            };
            const badge = isAdminPanel ? badgeCounts[item.href] : undefined;
            return (
              <Link key={item.href} href={item.href}>
                <div
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm transition-colors cursor-pointer ${
                    isActive
                      ? "bg-sidebar-accent text-sidebar-accent-foreground font-medium"
                      : "text-muted-foreground hover:bg-muted/50 hover:text-foreground"
                  }`}
                  data-testid={`nav-${item.label.toLowerCase()}`}
                >
                  <IconTile icon={item.icon} size="sm" tone={isActive ? "accent" : "neutral"} />
                  <span className="flex-1">{item.translated}</span>
                  {badge && badge.count > 0 && (
                    <span
                      className="min-w-5 rounded-full bg-amber-500/15 px-1.5 py-0.5 text-center text-[10px] font-semibold tabular-nums text-amber-700 dark:text-amber-300"
                      aria-label={`${badge.count} ${badge.label}`}
                      data-testid={badge.testId}
                    >
                      {badge.count}
                    </span>
                  )}
                </div>
              </Link>
            );
          })}

          {isAdminPanel && (
            <div className="pt-4 mt-4 border-t border-border">
              <Button asChild variant="outline" className="w-full justify-start">
                <a
                  href={getSurfaceUrl("user", "/dashboard?portal=user", window.location.hostname, window.location.origin)}
                  data-testid="link-user-space"
                >
                  <LayoutDashboard className="h-4 w-4 mr-2" />
                  {t("nav.userSpace")}
                </a>
              </Button>
            </div>
          )}
        </nav>

        {/* User profile + logout */}
        <div className="p-4 border-t border-border flex-shrink-0">
          <Link href="/settings">
            <div className="flex items-center gap-3 mb-3 px-2 py-1.5 rounded-md hover:bg-muted/50 transition-colors cursor-pointer group">
              <div className="h-9 w-9 rounded-full bg-primary flex items-center justify-center text-primary-foreground font-semibold flex-shrink-0 group-hover:bg-primary/80 transition-colors">
                {user?.name.charAt(0).toUpperCase()}
              </div>
              <div className="flex-1 min-w-0">
                <p
                  className="text-sm font-medium text-foreground truncate"
                  data-testid="text-username"
                >
                  {user?.name}
                </p>
                <p className="text-xs text-muted-foreground truncate">
                  {user?.email}
                </p>
              </div>
              <Settings className="h-3.5 w-3.5 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0" />
            </div>
          </Link>
          <Button
            variant="ghost"
            className="w-full justify-start text-muted-foreground hover:text-foreground"
            onClick={() => void logout()}
            data-testid="button-logout"
          >
            <LogOut className="h-4 w-4 mr-2" />
            {t("nav.logout")}
          </Button>
        </div>
      </aside>

      {/* Main content */}
      <div className="flex flex-col flex-1 min-w-0">
        {/* Top bar with hamburger toggle */}
        <header className="h-16 flex items-center gap-4 px-4 sm:px-6 bg-background sticky top-0 z-20 flex-shrink-0">
          <button
            onClick={() => setSidebarOpen(true)}
            className="lg:hidden relative p-2 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors"
            aria-label={t("nav.open")}
            data-testid="button-open-sidebar"
          >
            <Menu className="h-5 w-5" />
          </button>

          <div className="lg:hidden"><YookPayLogo size="sm" showText={false} /></div>

          <div className="ml-auto flex items-center gap-1.5">
            <h1 className="hidden sm:block text-base font-medium text-foreground capitalize mr-auto lg:order-first">
              {pageTitle}
            </h1>
            <NotificationBell href={isAdminPanel ? "/admin/notifications" : "/notifications"} />
            <ThemeControls />
            {isDashboard && (
              <>
                {kycApproved ? (
                  <span title={t("nav.kycVerified")} className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-primary text-primary-foreground">
                    <ShieldCheck className="h-2.5 w-2.5" />
                  </span>
                ) : kycData !== undefined ? (
                  <span title={t("nav.kycUnverified")} className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-red-500 text-white text-[9px] font-bold animate-pulse">
                    ?
                  </span>
                ) : null}
                {kybApproved && (
                  <span title={t("nav.kybVerified")} className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-primary text-primary-foreground">
                    <ShieldCheck className="h-2.5 w-2.5" />
                  </span>
                )}
              </>
            )}
          </div>
        </header>

        {/* Page content */}
        <main className="flex-1 min-w-0 overflow-x-hidden overflow-y-auto">
          <div className="w-full min-w-0 p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto">
            {children}
          </div>
        </main>
      </div>

    </div>
  );
}
