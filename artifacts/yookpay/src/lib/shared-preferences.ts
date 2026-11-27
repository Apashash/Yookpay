export const THEME_STORAGE_KEY = "yookpay-theme";
export const LANGUAGE_STORAGE_KEY = "yookpay-language";

const YOOKPAY_ROOT_DOMAIN = "yookpay.com";

function canShareAcrossYookPaySubdomains() {
  if (typeof window === "undefined") return false;
  const hostname = window.location.hostname.toLowerCase();
  return hostname === YOOKPAY_ROOT_DOMAIN || hostname.endsWith(`.${YOOKPAY_ROOT_DOMAIN}`);
}

export function readSharedPreference(key: string): string | null {
  if (typeof window === "undefined") return null;

  if (canShareAcrossYookPaySubdomains()) {
    const cookie = document.cookie
      .split("; ")
      .find((entry) => entry.startsWith(`${key}=`))
      ?.slice(key.length + 1);
    if (cookie) {
      try {
        return decodeURIComponent(cookie);
      } catch {
        return cookie;
      }
    }
  }

  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function writeSharedPreference(key: string, value: string) {
  if (typeof window === "undefined") return;

  try {
    window.localStorage.setItem(key, value);
  } catch {
    // The shared cookie remains available when browser storage is disabled.
  }

  if (!canShareAcrossYookPaySubdomains()) return;

  const secure = window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${key}=${encodeURIComponent(value)}; Domain=.${YOOKPAY_ROOT_DOMAIN}; Path=/; Max-Age=31536000; SameSite=Lax${secure}`;
}
