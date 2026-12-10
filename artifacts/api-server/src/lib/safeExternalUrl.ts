import { isIP } from "node:net";
import { isPublicWebhookAddress } from "./secureWebhookTarget";

export function safeHttpsLinkForDisplay(value: unknown): string | null {
  if (typeof value !== "string" || !value.trim()) return null;

  try {
    const url = new URL(value.trim());
    const hostname = url.hostname.toLowerCase().replace(/\.$/, "");
    if (
      url.protocol !== "https:" ||
      url.username ||
      url.password ||
      !hostname ||
      hostname === "localhost" ||
      hostname.endsWith(".localhost") ||
      hostname.endsWith(".local") ||
      hostname.endsWith(".internal") ||
      hostname.endsWith(".test")
    ) {
      return null;
    }

    const ipVersion = isIP(hostname.replace(/^\[|\]$/g, ""));
    if (ipVersion !== 0 && !isPublicWebhookAddress(hostname.replace(/^\[|\]$/g, ""))) {
      return null;
    }
    return url.toString();
  } catch {
    return null;
  }
}
