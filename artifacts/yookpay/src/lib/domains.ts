export const YOOKPAY_DOMAINS = {
  public: "yookpay.com",
  pay: "pay.yookpay.com",
  user: "backoffice-ashtech.yookpay.com",
  admin: "ashtech-backadmin.yookpay.com",
} as const;

export const YOOKPAY_API_ORIGIN = "https://api.yookpay.com";
export const YOOKPAY_DOCS_URL = "https://docs.yookpay.com";
export const ADMIN_USER_PORTAL_SESSION_KEY =
  "yookpay-admin-user-portal-user-id";

export type PortalSurface = keyof typeof YOOKPAY_DOMAINS;
export type AppSurface = PortalSurface | "development";

const USER_ROUTE =
  /^\/(?:dashboard|wallets|deposit|withdraw|transfer|transactions|notifications|settings|services|api-keys|kyc|yooklink)(?:\/|$)/;
const ADMIN_ROUTE = /^\/admin(?:\/|$)/;
const PUBLIC_ROUTE = /^\/(?:docs|health|pay)(?:\/|$)/;

export function getAppSurface(hostname: string): AppSurface {
  const normalizedHost = hostname.toLowerCase().replace(/\.$/, "");

  if (
    normalizedHost === YOOKPAY_DOMAINS.public ||
    normalizedHost === `www.${YOOKPAY_DOMAINS.public}` ||
    normalizedHost === "docs.yookpay.com"
  ) {
    return "public";
  }

  if (normalizedHost === YOOKPAY_DOMAINS.pay) return "pay";
  if (normalizedHost === YOOKPAY_DOMAINS.user) return "user";
  if (normalizedHost === YOOKPAY_DOMAINS.admin) return "admin";
  return "development";
}

export function getDomainRedirect(
  surface: AppSurface,
  pathname: string,
  role?: string | null,
  allowAdminUserPortal = false,
): { target: PortalSurface; path: string } | null {
  if (surface === "development") return null;

  if (surface === "pay") {
    if (/^\/pay(?:\/|$)/.test(pathname)) return null;
    if (
      pathname === "/login" ||
      pathname === "/register" ||
      pathname === "/forgot-password" ||
      pathname === "/reset-password" ||
      pathname === "/reset-password/new-password" ||
      USER_ROUTE.test(pathname)
    ) {
      return { target: "user", path: pathname };
    }
    if (ADMIN_ROUTE.test(pathname) || pathname === "/admin-recovery") {
      return { target: "admin", path: pathname };
    }
    return { target: "public", path: pathname };
  }

  if (surface === "public") {
    if (
      pathname === "/login" ||
      pathname === "/register" ||
      pathname === "/forgot-password" ||
      pathname === "/reset-password" ||
      pathname === "/reset-password/new-password" ||
      USER_ROUTE.test(pathname)
    ) {
      return { target: "user", path: pathname };
    }
    if (ADMIN_ROUTE.test(pathname) || pathname === "/admin-recovery") {
      return { target: "admin", path: pathname };
    }
    if (/^\/pay(?:\/|$)/.test(pathname)) {
      return { target: "pay", path: pathname };
    }
    return null;
  }

  if (surface === "user") {
    if (ADMIN_ROUTE.test(pathname) || pathname === "/admin-recovery") {
      return { target: "admin", path: pathname };
    }
    if (PUBLIC_ROUTE.test(pathname)) {
      return { target: "public", path: pathname };
    }
    if (role === "ADMIN" && !allowAdminUserPortal) {
      return {
        target: "admin",
        path: pathname === "/notifications" ? "/admin/notifications" : "/admin",
      };
    }
    return null;
  }

  if (pathname === "/register" || USER_ROUTE.test(pathname)) {
    return { target: "user", path: pathname };
  }
  if (PUBLIC_ROUTE.test(pathname)) {
    return { target: "public", path: pathname };
  }

  return null;
}

export function getSurfaceUrl(
  target: PortalSurface,
  path: string,
  currentHostname: string,
  currentOrigin: string,
): string {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const origin =
    getAppSurface(currentHostname) === "development"
      ? currentOrigin
      : `https://${YOOKPAY_DOMAINS[target]}`;

  const base = new URL(origin);
  const destination = new URL(normalizedPath, base);
  if (
    (base.protocol !== "https:" && base.protocol !== "http:") ||
    destination.origin !== base.origin
  ) {
    throw new Error("Invalid app redirect destination");
  }

  return destination.href;
}
