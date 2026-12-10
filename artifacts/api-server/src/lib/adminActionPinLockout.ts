import { sql } from "drizzle-orm";
import { db } from "@workspace/db";
import {
  ADMIN_ACTION_PIN_LOCKOUT_MS,
  ADMIN_ACTION_PIN_MAX_FAILED_ATTEMPTS,
  verifyAdminActionPin,
} from "../middlewares/adminActionPin";

const LOCKOUT_ROW_ID = 1;

export type AdminActionPinAttemptResult =
  | { status: "verified" }
  | { status: "invalid"; attemptsRemaining: number }
  | { status: "locked"; retryAfterSeconds: number };

type LockoutStateRow = {
  is_locked: number | string;
  retry_after_seconds: number | string | null;
  active_failures: number | string;
};

export function describeAdminActionPinLockoutFailure(error: unknown): string {
  const details = error && typeof error === "object"
    ? error as { name?: unknown; code?: unknown; errno?: unknown }
    : {};
  const safeName = typeof details.name === "string" && /^[A-Za-z][A-Za-z0-9_]{0,39}$/.test(details.name)
    ? details.name
    : "UnknownError";
  const safeCode = typeof details.code === "string" && /^[A-Za-z0-9_:-]{1,64}$/.test(details.code)
    ? details.code
    : "unknown";
  const safeErrno = typeof details.errno === "number" && Number.isSafeInteger(details.errno) && details.errno >= 0
    ? String(details.errno)
    : "unknown";

  return `name=${safeName} code=${safeCode} errno=${safeErrno}`;
}

function retrySeconds(value: unknown): number {
  const seconds = Number(value ?? 0);
  return Number.isFinite(seconds) ? Math.max(1, seconds) : 1;
}

/**
 * Verify and record attempts under a row lock. A singleton row makes the
 * cooldown global across admin accounts, source IPs, and API instances.
 */
export async function verifyAndRecordAdminActionPinAttempt(
  pin: string,
): Promise<AdminActionPinAttemptResult> {
  const isCorrectPin = verifyAdminActionPin(pin);

  return db.transaction(async (tx) => {
    await tx.execute(sql`
      INSERT INTO admin_action_pin_lockout (id, failed_attempts)
      VALUES (${LOCKOUT_ROW_ID}, 0)
      ON DUPLICATE KEY UPDATE id = VALUES(id)
    `);

    const result = await tx.execute(sql`
      SELECT
        CASE
          WHEN locked_until IS NOT NULL AND locked_until > CURRENT_TIMESTAMP(6)
          THEN 1 ELSE 0
        END AS is_locked,
        COALESCE(
          GREATEST(0, TIMESTAMPDIFF(SECOND, CURRENT_TIMESTAMP(6), locked_until)),
          0
        ) AS retry_after_seconds,
        CASE
          WHEN window_started_at IS NULL
            OR window_started_at <= DATE_SUB(CURRENT_TIMESTAMP(6), INTERVAL 30 MINUTE)
          THEN 0
          ELSE failed_attempts
        END AS active_failures
      FROM admin_action_pin_lockout
      WHERE id = ${LOCKOUT_ROW_ID}
      FOR UPDATE
    `);

    const state = (result as unknown as { rows: LockoutStateRow[] }).rows[0];
    if (!state) {
      throw new Error("Administrator action PIN lockout row is missing.");
    }

    if (Number(state.is_locked) === 1) {
      return {
        status: "locked",
        retryAfterSeconds: retrySeconds(state.retry_after_seconds),
      };
    }

    if (isCorrectPin) {
      await tx.execute(sql`
        UPDATE admin_action_pin_lockout
        SET failed_attempts = 0,
            window_started_at = NULL,
            locked_until = NULL,
            updated_at = CURRENT_TIMESTAMP(6)
        WHERE id = ${LOCKOUT_ROW_ID}
      `);
      return { status: "verified" };
    }

    const activeFailures = Number(state.active_failures);
    const failedAttempts = activeFailures + 1;
    const shouldLock = failedAttempts >= ADMIN_ACTION_PIN_MAX_FAILED_ATTEMPTS;
    await tx.execute(sql`
      UPDATE admin_action_pin_lockout
      SET failed_attempts = ${failedAttempts},
          window_started_at = CASE
            WHEN ${activeFailures === 0} THEN CURRENT_TIMESTAMP(6)
            ELSE window_started_at
          END,
          locked_until = CASE
            WHEN ${shouldLock} THEN DATE_ADD(CURRENT_TIMESTAMP(6), INTERVAL 30 MINUTE)
            ELSE NULL
          END,
          updated_at = CURRENT_TIMESTAMP(6)
      WHERE id = ${LOCKOUT_ROW_ID}
    `);

    if (shouldLock) {
      return {
        status: "locked",
        retryAfterSeconds: Math.ceil(ADMIN_ACTION_PIN_LOCKOUT_MS / 1000),
      };
    }

    return {
      status: "invalid",
      attemptsRemaining: ADMIN_ACTION_PIN_MAX_FAILED_ATTEMPTS - failedAttempts,
    };
  });
}
