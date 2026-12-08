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
