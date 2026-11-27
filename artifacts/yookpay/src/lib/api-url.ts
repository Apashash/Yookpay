import { YOOKPAY_API_ORIGIN } from "@/lib/domains";

const API_ORIGIN = import.meta.env.DEV ? "" : YOOKPAY_API_ORIGIN;

export function apiUrl(path: string): string {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  return `${API_ORIGIN}${normalizedPath}`;
}
