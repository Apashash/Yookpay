import type { AppSurface } from "@/lib/domains";

const AUTH_PATHS = new Set([
  "/login",
  "/register",
  "/forgot-password",
  "/reset-password",
  "/reset-password/new-password",
  "/admin-recovery",
]);

const PUBLIC_CONTENT_PATHS = new Set(["/docs", "/legal", "/health"]);

export function shouldRedirectToMaintenance(location: string, requestUrl?: string): boolean {
  const pathname = location.split(/[?#]/, 1)[0];
  if (pathname === "/") return false;

  if (pathname === "/login" || pathname === "/register") {
    if (!requestUrl) return false;

    let requestPath: string;
    try {
      requestPath = new URL(requestUrl, "https://api.yookpay.invalid").pathname;
    } catch {
      return false;
    }

    const submittedAuthPath = pathname === "/login" ? "/auth/login" : "/auth/register";
    return requestPath.replace(/\/+$/, "").endsWith(submittedAuthPath);
  }

  return true;
}

export function shouldShowMaintenancePage(
  surface: AppSurface,
  location: string,
  role: string | null | undefined,
  redirectsToAnotherSurface: boolean,
): boolean {
  const pathname = location.split(/[?#]/, 1)[0];

  if (surface === "public") return false;
  if (pathname === "/maintenance" || pathname === "/" || AUTH_PATHS.has(pathname)) return false;
  if (PUBLIC_CONTENT_PATHS.has(pathname) || redirectsToAnotherSurface) return false;

  // Public hosted payment links stay offline during maintenance, even for an admin.
  if (surface === "pay" && pathname.startsWith("/pay/")) return true;
  if (role === "ADMIN" && surface !== "pay") return false;

  return true;
}
