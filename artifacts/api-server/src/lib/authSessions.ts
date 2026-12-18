import jwt from "jsonwebtoken";
import { and, eq, lt } from "drizzle-orm";
import { db } from "@workspace/db";
import { authSessionsTable } from "@workspace/db/schema";
import { getJwtSecret } from "./authSecrets";
import {
  createAuthSessionId,
  hashAuthSessionId,
  isAuthSessionRecordActive,
  isValidAuthSessionId,
} from "./authSessionUtils";

export const AUTH_SESSION_ACTIVE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export async function createAuthSessionRecord(
  userId: number,
  now = new Date(),
): Promise<string> {
  if (!Number.isSafeInteger(userId) || userId <= 0) {
    throw new Error("Invalid user identity for session.");
  }

  const sessionId = createAuthSessionId();
  const expiresAt = new Date(now.getTime() + AUTH_SESSION_ACTIVE_TTL_MS);

  await db.delete(authSessionsTable).where(lt(authSessionsTable.expiresAt, now));
  await db.insert(authSessionsTable).values({
    userId,
    sessionHash: hashAuthSessionId(sessionId),
    expiresAt,
  });

  return sessionId;
}

export async function hasActiveAuthSession(
  userId: number,
  sessionId: string,
  now = Date.now(),
): Promise<boolean> {
  if (!Number.isSafeInteger(userId) || !isValidAuthSessionId(sessionId)) return false;

  const [record] = await db
    .select({
      userId: authSessionsTable.userId,
      sessionHash: authSessionsTable.sessionHash,
      expiresAt: authSessionsTable.expiresAt,
    })
    .from(authSessionsTable)
    .where(and(
      eq(authSessionsTable.userId, userId),
      eq(authSessionsTable.sessionHash, hashAuthSessionId(sessionId)),
    ))
    .limit(1);

  return isAuthSessionRecordActive(record, userId, sessionId, now);
}

export async function revokeAuthSessionFromToken(token: string | null): Promise<void> {
  if (!token) return;

  const secret = getJwtSecret();
  if (!secret) throw new Error("Secure authentication secret is not configured");

  let payload: { userId?: number; sessionId?: string };
  try {
    payload = jwt.verify(token, secret, { algorithms: ["HS256"] }) as typeof payload;
  } catch {
    return;
  }

  if (!Number.isSafeInteger(payload.userId) || !isValidAuthSessionId(payload.sessionId)) {
    return;
  }

  await db
    .delete(authSessionsTable)
    .where(and(
      eq(authSessionsTable.userId, payload.userId!),
      eq(authSessionsTable.sessionHash, hashAuthSessionId(payload.sessionId)),
    ));
}
