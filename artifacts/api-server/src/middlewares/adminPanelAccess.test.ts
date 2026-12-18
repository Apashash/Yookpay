import assert from "node:assert/strict";
import { test } from "node:test";
import type { Response } from "express";
import type { AuthRequest } from "./authMiddleware";
import {
  ADMIN_PANEL_ACCESS_IDLE_TTL_SECONDS,
  ADMIN_PANEL_ACCESS_TOKEN_HEADER,
  adminPanelAccessMiddleware,
  hasAdminPanelAccess,
  issueAdminPanelAccessToken,
  revokeAdminPanelAccessToken,
} from "./adminPanelAccess";

test("admin panel access tokens are bound to one administrator and expire after inactivity", () => {
  const now = 1_800_000_000_000;
  const token = issueAdminPanelAccessToken(17, now);
  const idleTtlMs = ADMIN_PANEL_ACCESS_IDLE_TTL_SECONDS * 1000;

  assert.equal(hasAdminPanelAccess(token, 18, now + 1), false);
  assert.equal(hasAdminPanelAccess(token, 17, now + idleTtlMs - 1), true);
  assert.equal(hasAdminPanelAccess(token, 17, now + idleTtlMs + 1), true);
  assert.equal(hasAdminPanelAccess(token, 17, now + 2 * idleTtlMs + 2), false);
});

test("admin panel access tokens expire at their maximum lifetime and can be revoked", () => {
  const now = 1_800_000_000_000;
  const token = issueAdminPanelAccessToken(23, now);

  assert.equal(hasAdminPanelAccess(token, 23, now + 12 * 60 * 60 * 1000), false);

  const nextToken = issueAdminPanelAccessToken(23, now);
  revokeAdminPanelAccessToken(nextToken, 24);
  assert.equal(hasAdminPanelAccess(nextToken, 23, now + 1), true);
  revokeAdminPanelAccessToken(nextToken, 23);
  assert.equal(hasAdminPanelAccess(nextToken, 23, now + 2), false);
});

test("admin panel routes fail closed without a valid access token", () => {
  let statusCode = 0;
  let responseBody: unknown;
  let nextCalled = false;
  const token = issueAdminPanelAccessToken(31);
  const req = {
    method: "GET",
    userId: 31,
    get: (header: string) => header === ADMIN_PANEL_ACCESS_TOKEN_HEADER ? token : undefined,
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

  const missingTokenReq = {
    method: "GET",
    userId: 31,
    get: () => undefined,
  } as unknown as AuthRequest;
  adminPanelAccessMiddleware(missingTokenReq, res, () => {
    nextCalled = true;
  });
  assert.equal(statusCode, 428);
  assert.equal(nextCalled, false);
  assert.equal(
    (responseBody as { code?: string }).code,
    "ADMIN_PANEL_PIN_REQUIRED",
  );

  adminPanelAccessMiddleware(req, res, () => {
    nextCalled = true;
  });
  assert.equal(nextCalled, true);
});
