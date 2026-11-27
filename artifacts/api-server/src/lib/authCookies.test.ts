import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import type { Request, Response } from "express";
import { createCsrfCookie, getRequestSessionToken, validateCsrfToken } from "./authCookies";

const originalSessionSecret = process.env.SESSION_SECRET;
const originalJwtSecret = process.env.JWT_SECRET;

afterEach(() => {
  if (originalSessionSecret === undefined) delete process.env.SESSION_SECRET;
  else process.env.SESSION_SECRET = originalSessionSecret;
  if (originalJwtSecret === undefined) delete process.env.JWT_SECRET;
  else process.env.JWT_SECRET = originalJwtSecret;
});

test("CSRF tokens are signed and must match the HttpOnly cookie", () => {
  delete process.env.JWT_SECRET;
  process.env.SESSION_SECRET = "test-session-secret-with-at-least-32-characters";
  const cookieCalls: Array<{ name: string; value: string; options: Record<string, unknown> }> = [];
  const request = {
    secure: true,
    get: () => "https",
    cookies: {},
  } as unknown as Request;
  const response = {
    cookie: (name: string, value: string, options: Record<string, unknown>) => {
      cookieCalls.push({ name, value, options });
    },
  } as unknown as Response;

  const token = createCsrfCookie(request, response);
  assert.equal(validateCsrfToken(token, token), true);
  assert.equal(validateCsrfToken(`${token}x`, token), false);
  assert.equal(validateCsrfToken(token, `${token}x`), false);
  assert.equal(cookieCalls[0]?.name, "__Host-yookpay_csrf");
  assert.equal(cookieCalls[0]?.options.httpOnly, true);
  assert.equal(cookieCalls[0]?.options.secure, true);
  assert.equal(cookieCalls[0]?.options.sameSite, "lax");
  assert.equal(cookieCalls[0]?.options.path, "/");
});

test("CSRF creation fails closed without a strong session secret", () => {
  delete process.env.JWT_SECRET;
  delete process.env.SESSION_SECRET;
  const request = { secure: false, get: () => undefined, cookies: {} } as unknown as Request;
  const response = { cookie() { throw new Error("must not set a cookie"); } } as unknown as Response;
  assert.throws(() => createCsrfCookie(request, response), /not configured/i);
});

test("protected routes use cookie sessions and ignore Authorization bearer headers", () => {
  const cookieSession = "signed-cookie-session";
  const cookieRequest = {
    secure: true,
    get: () => "https",
    cookies: { "__Host-yookpay_session": cookieSession },
    headers: { authorization: "Bearer legacy-session" },
  } as unknown as Request;
  const bearerOnlyRequest = {
    secure: true,
    get: () => "https",
    cookies: {},
    headers: { authorization: "Bearer legacy-session" },
  } as unknown as Request;

  assert.equal(getRequestSessionToken(cookieRequest), cookieSession);
  assert.equal(getRequestSessionToken(bearerOnlyRequest), null);
});
