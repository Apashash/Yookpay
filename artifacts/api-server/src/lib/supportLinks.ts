export type SupportLinkKey = "whatsapp_url" | "facebook_url" | "telegram_url" | "phone_url";

export type SupportLinks = Record<SupportLinkKey, string>;

const ALLOWED_HOSTS: Record<Exclude<SupportLinkKey, "phone_url">, readonly string[]> = {
  whatsapp_url: ["wa.me", "whatsapp.com"],
  facebook_url: ["facebook.com"],
  telegram_url: ["t.me", "telegram.me", "telegram.org"],
};

function hostMatches(hostname: string, allowedHost: string): boolean {
  return hostname === allowedHost || hostname.endsWith(`.${allowedHost}`);
}

function isSafeHttpsUrl(value: string): URL | null {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password || !url.hostname) return null;
    return url;
  } catch {
    return null;
  }
}

export function isSafeSupportLink(key: SupportLinkKey, value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return true;

  if (key === "phone_url" && /^tel:\+?[0-9][0-9 -]{2,24}$/i.test(trimmed)) {
    return true;
  }

  const url = isSafeHttpsUrl(trimmed);
  if (!url) return false;
  if (key === "phone_url") return true;

  return ALLOWED_HOSTS[key].some((host) => hostMatches(url.hostname.toLowerCase(), host));
}

export function sanitizePublicSupportLinks(input: Partial<Record<SupportLinkKey, unknown>>): SupportLinks {
  const keys: SupportLinkKey[] = ["whatsapp_url", "facebook_url", "telegram_url", "phone_url"];
  return Object.fromEntries(keys.map((key) => {
    const value = input[key];
    return [key, typeof value === "string" && isSafeSupportLink(key, value) ? value.trim() : ""];
  })) as SupportLinks;
}
