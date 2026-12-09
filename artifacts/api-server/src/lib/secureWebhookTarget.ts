import { lookup } from "node:dns/promises";
import type { LookupAddress } from "node:dns";
import https from "node:https";
import { isIP } from "node:net";
import { createHmac } from "node:crypto";

type ResolvedTarget = {
  url: URL;
  hostname: string;
  addresses: LookupAddress[];
};

export function getWebhookSigningSecret(): string | null {
  for (const candidate of [process.env.WEBHOOK_SIGNING_SECRET, process.env.SESSION_SECRET]) {
    const secret = candidate?.trim() ?? "";
    if (secret.length >= 32) return secret;
  }
  return null;
}

export function getWebhookSigningSecretForMerchant(userId: number, version: number): string | null {
  const masterSecret = getWebhookSigningSecret();
  if (!masterSecret) return null;
  if (!Number.isSafeInteger(userId) || userId <= 0) return null;
  if (!Number.isSafeInteger(version) || version < 0) return null;
  if (version === 0) return masterSecret;

  return createHmac("sha256", masterSecret)
    .update(`yookpay:webhook:v1:${userId}:${version}`)
    .digest("hex");
}

export function isPublicWebhookAddress(address: string): boolean {
  if (isIP(address) === 4) {
    const [a, b] = address.split(".").map(Number);
    return !(
      a === 0 || a === 10 || a === 127 || a >= 224 ||
      (a === 100 && b >= 64 && b <= 127) ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && (b === 0 || b === 168)) ||
      (a === 192 && b === 88) ||
      (a === 198 && (b === 18 || b === 19 || b === 51)) ||
      (a === 203 && b === 0)
    );
  }

  if (isIP(address) !== 6) return false;
  const normalized = address.toLowerCase().split("%")[0] ?? "";
  const firstHextet = Number.parseInt(normalized.split(":")[0] || "0", 16);
  return (
    (firstHextet & 0xe000) === 0x2000 &&
    !normalized.startsWith("2001:db8:") &&
    !normalized.startsWith("2001:10:")
  );
}

async function resolveSafeTarget(rawUrl: string): Promise<ResolvedTarget> {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    throw new Error("Invalid webhook URL");
  }

  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    url.hash ||
    (url.port && url.port !== "443") ||
    !url.hostname ||
    isIP(url.hostname.replace(/^\[|\]$/g, "")) !== 0
  ) {
    throw new Error("Webhook URL must use a public HTTPS hostname on port 443");
  }

  const hostname = url.hostname.toLowerCase().replace(/\.$/, "");
  if (
    hostname === "localhost" ||
    hostname.endsWith(".localhost") ||
    hostname.endsWith(".local") ||
    hostname.endsWith(".internal") ||
    hostname.endsWith(".test")
  ) {
    throw new Error("Private webhook hosts are not allowed");
  }

  const addresses = await lookup(hostname, { all: true, verbatim: true });
  if (addresses.length === 0 || addresses.some(({ address }) => !isPublicWebhookAddress(address))) {
    throw new Error("Private or reserved webhook addresses are not allowed");
  }

  return { url, hostname, addresses };
}

export async function isSafeWebhookTarget(rawUrl: string): Promise<boolean> {
  try {
    await resolveSafeTarget(rawUrl);
    return true;
  } catch {
    return false;
  }
}

export async function postSignedWebhook(
  rawUrl: string,
  body: string,
  event: string,
  secret: string,
): Promise<{ status: number; hostname: string }> {
  const target = await resolveSafeTarget(rawUrl);
  const signature = createHmac("sha256", secret).update(body).digest("hex");
  const addresses = target.addresses;
  const pinnedLookup = ((_hostname: string, options: { all?: boolean } | number, callback: (...args: any[]) => void) => {
    if (typeof options === "object" && options.all) {
      callback(null, addresses);
      return;
    }
    const first = addresses[0]!;
    callback(null, first.address, first.family);
  }) as any;

  const status = await new Promise<number>((resolve, reject) => {
    const request = https.request(target.url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Content-Length": Buffer.byteLength(body),
        "X-YookPay-Event": event,
        "X-YookPay-Signature": `sha256=${signature}`,
      },
      lookup: pinnedLookup,
      timeout: 10_000,
    }, (response) => {
      response.resume();
      resolve(response.statusCode ?? 0);
    });
    request.on("timeout", () => request.destroy(new Error("Webhook request timed out")));
    request.on("error", reject);
    request.end(body);
  });

  return { status, hostname: target.hostname };
}
