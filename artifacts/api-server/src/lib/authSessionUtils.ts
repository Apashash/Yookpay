import { createHash, randomBytes } from "node:crypto";

export function isValidAuthSessionId(value: unknown): value is string {
  return typeof value === "string" && /^[A-Za-z0-9_-]{43}$/.test(value);
}

export function createAuthSessionId(): string {
  return randomBytes(32).toString("base64url");
}

export function hashAuthSessionId(sessionId: string): string {
  return createHash("sha256").update(sessionId, "utf8").digest("hex");
}

export function isAuthSessionRecordActive(
  record: {
    userId: number;
    sessionHash: string;
    expiresAt: Date;
  } | undefined,
  userId: number,
  sessionId: string,
  now = Date.now(),
): boolean {
  return Boolean(
    record &&
    record.userId === userId &&
    record.sessionHash === hashAuthSessionId(sessionId) &&
    record.expiresAt.getTime() > now,
  );
}
