import assert from "node:assert/strict";
import type { Request, Response } from "express";
import { test } from "node:test";
import { csrfMiddleware } from "./csrfMiddleware";

type MiddlewareResult = {
  nextCalled: boolean;
  statusCode: number | null;
  body: unknown;
};

function runMiddleware({
  method = "POST",
  path = "/api/payment-links/public/example-token/pay",
  origin,
}: {
  method?: string;
  path?: string;
  origin?: string;
} = {}): MiddlewareResult {
  let nextCalled = false;
  let statusCode: number | null = null;
  let body: unknown;
  const req = {
    method,
    path,
    secure: false,
    cookies: {},
    get(name: string) {
      return name.toLowerCase() === "origin" ? origin : undefined;
    },
  } as unknown as Request;
  const res = {
    status(code: number) {
      statusCode = code;
      return this;
    },
    json(value: unknown) {
      body = value;
      return this;
    },
  } as unknown as Response;

  csrfMiddleware(req, res, () => {
    nextCalled = true;
  });

  return { nextCalled, statusCode, body };
}

test("allows public payment-link actions from the production payment origin", () => {
  const previousEnvironment = process.env.NODE_ENV;
  process.env.NODE_ENV = "production";

  try {
    for (const action of ["pay", "pay-card", "pay-crypto"]) {
      const result = runMiddleware({
        path: `/api/payment-links/public/example-token/${action}`,
        origin: "https://pay.yookpay.com",
      });
      assert.equal(result.nextCalled, true, `${action} should reach its handler`);
      assert.equal(result.statusCode, null);
    }
  } finally {
    if (previousEnvironment === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previousEnvironment;
  }
});

test("keeps CSRF protection for other origins and unrelated routes", () => {
  const previousEnvironment = process.env.NODE_ENV;
  process.env.NODE_ENV = "production";

  try {
    const untrustedOrigin = runMiddleware({
      origin: "https://attacker.example",
    });
    assert.equal(untrustedOrigin.nextCalled, false);
    assert.equal(untrustedOrigin.statusCode, 403);

    const unrelatedRoute = runMiddleware({
      path: "/api/payment-links/public/example-token/cancel",
      origin: "https://pay.yookpay.com",
    });
    assert.equal(unrelatedRoute.nextCalled, false);
    assert.equal(unrelatedRoute.statusCode, 403);
  } finally {
    if (previousEnvironment === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previousEnvironment;
  }
});

test("allows development preview origins only outside production", () => {
  const previousEnvironment = process.env.NODE_ENV;

  try {
    process.env.NODE_ENV = "development";
    const developmentOrigin = runMiddleware({
      origin: "https://workspace.replit.dev",
    });
    assert.equal(developmentOrigin.nextCalled, true);

    process.env.NODE_ENV = "production";
    const productionOrigin = runMiddleware({
      origin: "https://workspace.replit.dev",
    });
    assert.equal(productionOrigin.nextCalled, false);
    assert.equal(productionOrigin.statusCode, 403);
  } finally {
    if (previousEnvironment === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previousEnvironment;
  }
});
