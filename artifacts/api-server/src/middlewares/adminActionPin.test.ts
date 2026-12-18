import assert from "node:assert/strict";
import { test } from "node:test";
import type { Response } from "express";
import type { AuthRequest } from "./authMiddleware";
import {
  ADMIN_ACTION_PIN_LOCKOUT_MS,
  ADMIN_ACTION_PIN_MAX_FAILED_ATTEMPTS,
  adminActionPinMiddleware,
  consumeAdminActionToken,
  issueAdminActionToken,
  isAdminActionPinConfigured,
  verifyAdminActionPin,
} from "./adminActionPin";

test("administrator PIN locks after three failures for thirty minutes", () => {
  assert.equal(ADMIN_ACTION_PIN_MAX_FAILED_ATTEMPTS, 3);
  assert.equal(ADMIN_ACTION_PIN_LOCKOUT_MS, 30 * 60 * 1000);
});

test("administrator action PIN accepts only the configured four digits", () => {
  const previousPin = process.env.ADMIN_ACTION_PIN;
  try {
    process.env.ADMIN_ACTION_PIN = "0042";
    assert.equal(isAdminActionPinConfigured(), true);
    assert.equal(verifyAdminActionPin("0042"), true);
    assert.equal(verifyAdminActionPin("42"), false);
    assert.equal(verifyAdminActionPin("0043"), false);
    assert.equal(verifyAdminActionPin("abcd"), false);

    process.env.ADMIN_ACTION_PIN = "42";
    assert.equal(isAdminActionPinConfigured(), false);
    assert.equal(verifyAdminActionPin("42"), false);
  } finally {
    if (previousPin === undefined) delete process.env.ADMIN_ACTION_PIN;
    else process.env.ADMIN_ACTION_PIN = previousPin;
  }
});

test("action tokens are bound to one admin, session, method and path, then consumed", () => {
  const now = 1_800_000_000_000;
  const token = issueAdminActionToken({
    adminId: 17,
    sessionId: "admin-session-a",
    method: "patch",
    path: "/api/admin/transactions/123/status",
  }, now);

  assert.equal(consumeAdminActionToken(token, {
    adminId: 18,
    sessionId: "admin-session-a",
    method: "PATCH",
    path: "/api/admin/transactions/123/status",
  }, now + 1), false);
  assert.equal(consumeAdminActionToken(token, {
    adminId: 17,
    sessionId: "admin-session-a",
    method: "PATCH",
    path: "/api/admin/transactions/124/status",
  }, now + 1), false);
  assert.equal(consumeAdminActionToken(token, {
    adminId: 17,
    sessionId: "admin-session-a",
    method: "PATCH",
    path: "/api/admin/transactions/123/status",
  }, now + 1), false);

  const otherSessionToken = issueAdminActionToken({
    adminId: 17,
    sessionId: "admin-session-a",
    method: "PATCH",
    path: "/api/admin/transactions/123/status",
  }, now);
  assert.equal(consumeAdminActionToken(otherSessionToken, {
    adminId: 17,
    sessionId: "admin-session-b",
    method: "PATCH",
    path: "/api/admin/transactions/123/status",
  }, now + 1), false);

  const nextToken = issueAdminActionToken({
    adminId: 17,
    sessionId: "admin-session-a",
    method: "PATCH",
    path: "/api/admin/transactions/123/status",
  }, now);
  assert.equal(consumeAdminActionToken(nextToken, {
    adminId: 17,
    sessionId: "admin-session-a",
    method: "PATCH",
    path: "/api/admin/transactions/123/status?ignored=true",
  }, now + 1), true);
  assert.equal(consumeAdminActionToken(nextToken, {
    adminId: 17,
    sessionId: "admin-session-a",
    method: "PATCH",
    path: "/api/admin/transactions/123/status",
  }, now + 2), false);
});

test("action tokens expire", () => {
  const now = 1_800_000_000_000;
  const token = issueAdminActionToken({
    adminId: 17,
    sessionId: "admin-session-a",
    method: "DELETE",
    path: "/api/admin/users/9",
  }, now);
  assert.equal(consumeAdminActionToken(token, {
    adminId: 17,
    sessionId: "admin-session-a",
    method: "DELETE",
    path: "/api/admin/users/9",
  }, now + 90_001), false);
});

test("admin writes fail closed when the environment PIN is not configured", () => {
  const previousPin = process.env.ADMIN_ACTION_PIN;
  delete process.env.ADMIN_ACTION_PIN;
  let statusCode = 0;
  let responseBody: unknown;
  let nextCalled = false;
  const req = {
    method: "PATCH",
    originalUrl: "/api/admin/transactions/123/status",
    userId: 17,
    get: () => undefined,
  } as unknown as AuthRequest;
  const res = {
    status(code: number) {
      statusCode = code;
      return this;
    },
    json(body: unknown) {
      responseBody = body;
      return this;
    },
  } as unknown as Response;

  try {
    adminActionPinMiddleware(req, res, () => { nextCalled = true; });
    assert.equal(statusCode, 503);
    assert.equal(nextCalled, false);
    assert.equal(
      (responseBody as { code?: string }).code,
      "ADMIN_ACTION_PIN_NOT_CONFIGURED",
    );
  } finally {
    if (previousPin !== undefined) process.env.ADMIN_ACTION_PIN = previousPin;
  }
});

test("admin writes pass only with a fresh token for the matching action", () => {
  const previousPin = process.env.ADMIN_ACTION_PIN;
  process.env.ADMIN_ACTION_PIN = "0042";
  const path = "/api/admin/transactions/123/status";
  const token = issueAdminActionToken({
    adminId: 17,
    sessionId: "admin-session-a",
    method: "PATCH",
    path,
  });
  let nextCalled = false;
  let statusCode = 0;
  const req = {
    method: "PATCH",
    originalUrl: path,
    userId: 17,
    sessionId: "admin-session-a",
    get: (header: string) => header === "x-admin-action-token" ? token : undefined,
  } as unknown as AuthRequest;
  const res = {
    status(code: number) {
      statusCode = code;
      return this;
    },
    json() {
      return this;
    },
  } as unknown as Response;

  try {
    adminActionPinMiddleware(req, res, () => { nextCalled = true; });
    assert.equal(nextCalled, true);
    assert.equal(statusCode, 0);

    nextCalled = false;
    adminActionPinMiddleware(req, res, () => { nextCalled = true; });
    assert.equal(nextCalled, false);
    assert.equal(statusCode, 428);
  } finally {
    if (previousPin === undefined) delete process.env.ADMIN_ACTION_PIN;
    else process.env.ADMIN_ACTION_PIN = previousPin;
  }
});
