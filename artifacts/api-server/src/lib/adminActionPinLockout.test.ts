import assert from "node:assert/strict";
import { test } from "node:test";
import { sql } from "drizzle-orm";
import { db, pool } from "@workspace/db";
import {
  describeAdminActionPinLockoutFailure,
  verifyAndRecordAdminActionPinAttempt,
} from "./adminActionPinLockout";

const testDatabaseUrl = process.env.ADMIN_ACTION_PIN_TEST_DATABASE_URL;

test("lockout diagnostics include only safe database error identifiers", () => {
  assert.equal(
    describeAdminActionPinLockoutFailure({
      name: "SqlError",
      code: "ER_BAD_FIELD_ERROR",
      errno: 1054,
      sqlMessage: "contains private query details",
    }),
    "phase=unknown reason=unknown name=SqlError causeName=none code=ER_BAD_FIELD_ERROR errno=1054",
  );
  assert.equal(
    describeAdminActionPinLockoutFailure({
      name: "Error",
      phase: "read_lockout_state",
      cause: Object.assign(new Error("Unknown column `locked_until`"), {
        code: "ER_BAD_FIELD_ERROR",
        errno: 1054,
      }),
    }),
    "phase=read_lockout_state reason=unknown name=Error causeName=Error code=ER_BAD_FIELD_ERROR errno=1054",
  );
  assert.equal(
    describeAdminActionPinLockoutFailure(
      new Error("Administrator action PIN lockout row is missing."),
    ),
    "phase=unknown reason=state_row_missing name=Error causeName=none code=unknown errno=unknown",
  );
  assert.equal(
    describeAdminActionPinLockoutFailure({
      name: "Database Error",
      code: "secret value",
      errno: -1,
    }),
    "phase=unknown reason=unknown name=UnknownError causeName=none code=unknown errno=unknown",
  );
});

test("persistent PIN lockout is global and serializes concurrent failures", {
  skip: testDatabaseUrl ? false : "Set ADMIN_ACTION_PIN_TEST_DATABASE_URL to a local test database.",
}, async () => {
  const previousDatabaseUrl = process.env.HOSTINGER_MYSQL_DATABASE_URL;
  const previousDriver = process.env.YOOKPAY_DATABASE_DRIVER;
  const previousPin = process.env.ADMIN_ACTION_PIN;

  process.env.HOSTINGER_MYSQL_DATABASE_URL = testDatabaseUrl!;
  process.env.YOOKPAY_DATABASE_DRIVER = "mysql";
  process.env.ADMIN_ACTION_PIN = "0042";

  try {
    await db.execute(sql`
      UPDATE admin_action_pin_lockout
      SET failed_attempts = 0,
          window_started_at = NULL,
          locked_until = NULL,
          updated_at = CURRENT_TIMESTAMP(6)
      WHERE id = 1
    `);

    const attempts = await Promise.all(
      Array.from({ length: 5 }, () => verifyAndRecordAdminActionPinAttempt("9999")),
    );
    assert.equal(attempts.filter((attempt) => attempt.status === "invalid").length, 2);
    assert.equal(attempts.filter((attempt) => attempt.status === "locked").length, 3);

    const correctPinWhileLocked = await verifyAndRecordAdminActionPinAttempt("0042");
    assert.equal(correctPinWhileLocked.status, "locked");
  } finally {
    await db.execute(sql`
      UPDATE admin_action_pin_lockout
      SET failed_attempts = 0,
          window_started_at = NULL,
          locked_until = NULL,
          updated_at = CURRENT_TIMESTAMP(6)
      WHERE id = 1
    `);
    await pool.end();
    if (previousDatabaseUrl === undefined) delete process.env.HOSTINGER_MYSQL_DATABASE_URL;
    else process.env.HOSTINGER_MYSQL_DATABASE_URL = previousDatabaseUrl;
    if (previousDriver === undefined) delete process.env.YOOKPAY_DATABASE_DRIVER;
    else process.env.YOOKPAY_DATABASE_DRIVER = previousDriver;
    if (previousPin === undefined) delete process.env.ADMIN_ACTION_PIN;
    else process.env.ADMIN_ACTION_PIN = previousPin;
  }
});
