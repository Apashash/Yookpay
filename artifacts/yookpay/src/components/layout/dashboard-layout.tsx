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
  LightningIcon as Zap,
  CoinsIcon as Coins,
  HistoryIcon as History,
  MoneyIcon as BadgeDollarSign,
  PaymentLinkIcon as Link2,
  SupportIcon as Headphones,
  ServerIcon as ServerCog,
  ProvidersIcon as Route,
  VerificationIcon,
  IconTile,
} from "@/components/product-icons";
import { YookPayLogo } from "@/components/yookpay-logo";
import { Button } from "@/components/ui/button";
import { NotificationBell } from "@/components/notification-bell";
import { SupportFloat } from "@/components/support-float";
import { ThemeToggle } from "@/components/theme-toggle";
import { recordLogoTap, type LogoTapState } from "@/lib/logo-taps";

interface DashboardLayoutProps {
  children: React.ReactNode;
}

export function DashboardLayout({ children }: DashboardLayoutProps) {
  const { user, logout } = useAuth();
  const [location, navigate] = useLocation();
  const logoTaps = useRef<LogoTapState | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const isAdminPanel = user?.role === "ADMIN" &&
    (location === "/admin" || location.startsWith("/admin/"));

  const isDashboard = location === "/dashboard";
  const { data: kycData } = useQuery<{ profile: { kycStatus: string; kybStatus: string } | null }>({
    queryKey: ["kyc-status-layout"],
    queryFn: () => customFetch("/api/kyc"),
    enabled: isDashboard && !!user,
    staleTime: 30_000,
  });
  const kycApproved = kycData?.profile?.kycStatus === "APPROVED";
  const kybApproved = kycData?.profile?.kybStatus === "APPROVED";

  const { data: notifData } = useQuery<{ unreadCount: number }>({
    queryKey: ["notifications"],
    queryFn: () => customFetch("/api/notifications"),
    refetchInterval: 30_000,
    staleTime: 20_000,
    enabled: !!user,
    select: (d: any) => ({ unreadCount: d.unreadCount ?? 0 }),
  });
  const unreadCount = notifData?.unreadCount ?? 0;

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
    { href: "/dashboard",    label: "Dashboard",     icon: LayoutDashboard },
    { href: "/deposit",      label: "Dépôt",          icon: ArrowDownToLine },
    { href: "/withdraw",     label: "Retrait",        icon: ArrowUpFromLine },
    { href: "/transfer",     label: "Échange",         icon: ArrowRightLeft },
    { href: "/transactions", label: "Transactions",   icon: ListOrdered },
    { href: "/yooklink",     label: "YookLink",       icon: Link2 },
    { href: "/services",     label: "Mes Services",   icon: Briefcase },
    { href: "/api-keys",     label: "Clé API",        icon: KeyRound },
    { href: "/kyc",          label: "KYC / KYB",      icon: VerificationIcon },
    { href: "/settings",     label: "Paramètres",     icon: Settings },
  ];

  const adminItems = [
    { href: "/admin",               label: "Vue d'ensemble", icon: LayoutDashboard },
    { href: "/admin/users",         label: "Utilisateurs",   icon: Users },
    { href: "/admin/kyc",           label: "File KYC",       icon: FileCheck },
    { href: "/admin/provider-config", label: "Fournisseurs",  icon: Route },
    { href: "/admin/pixpay-config", label: "PixPay",         icon: Zap },
    { href: "/admin/transactions",  label: "Transactions",   icon: History },
    { href: "/admin/exchanges",     label: "Échanges",       icon: Coins },
    { href: "/admin/fees",          label: "Grille des frais", icon: BadgeDollarSign },
    { href: "/admin/support-links", label: "Liens support",    icon: Headphones },
    { href: "/admin/env-check",     label: "Diagnostic ENV",   icon: ServerCog },
  ];

  const visibleItems = isAdminPanel ? adminItems : navItems;
  const pageTitle = isAdminPanel ? "Administration" : location.split("/")[1] || "Dashboard";

  return (
    <div className="flex h-[100dvh] bg-background overflow-hidden">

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
        {/* Sidebar header with logo + bell + close button */}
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
          <div className="flex items-center gap-1">
            <NotificationBell />
            <button
              onClick={() => setSidebarOpen(false)}
              className="lg:hidden p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors"
              aria-label="Close menu"
              data-testid="button-close-sidebar"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Navigation links */}
        <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-1">
          <p className="px-3 pb-3 text-xs font-semibold text-muted-foreground uppercase tracking-widest">
            {isAdminPanel ? "Panneau administrateur" : "Espace utilisateur"}
          </p>
          {visibleItems.map((item) => {
            const isActive =
              location === item.href || (item.href !== "/admin" && location.startsWith(`${item.href}/`));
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
                  <span>{item.label}</span>
                </div>
              </Link>
            );
          })}

          {isAdminPanel && (
            <div className="pt-4 mt-4 border-t border-border">
              <Button asChild variant="outline" className="w-full justify-start">
                <Link href="/dashboard">
                  <LayoutDashboard className="h-4 w-4 mr-2" />
                  Espace utilisateur
                </Link>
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
            onClick={logout}
            data-testid="button-logout"
          >
            <LogOut className="h-4 w-4 mr-2" />
            Déconnexion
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
            aria-label="Open menu"
            data-testid="button-open-sidebar"
          >
            <Menu className={`h-5 w-5 ${unreadCount > 0 ? "text-red-500 animate-pulse" : ""}`} />
            {unreadCount > 0 && (
              <span className="absolute top-1 right-1 flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-red-500" />
              </span>
            )}
          </button>

          <div className="lg:hidden"><YookPayLogo size="sm" showText={false} /></div>

          <div className="ml-auto flex items-center gap-1.5">
            <h1 className="hidden sm:block text-base font-medium text-foreground capitalize mr-auto lg:order-first">
              {pageTitle}
            </h1>
            <ThemeToggle />
            {isDashboard && (
              <>
                {kycApproved ? (
                  <span title="KYC Vérifié" className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-primary text-primary-foreground">
                    <ShieldCheck className="h-2.5 w-2.5" />
                  </span>
                ) : kycData !== undefined ? (
                  <span title="KYC non vérifié" className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-red-500 text-white text-[9px] font-bold animate-pulse">
                    ?
                  </span>
                ) : null}
                {kybApproved && (
                  <span title="KYB Vérifié" className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-primary text-primary-foreground">
                    <ShieldCheck className="h-2.5 w-2.5" />
                  </span>
                )}
              </>
            )}
          </div>
        </header>

        {/* Page content */}
        <main className="flex-1 overflow-y-auto">
          <div className="p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto">
            {children}
          </div>
        </main>
      </div>

    </div>
  );
}
