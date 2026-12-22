import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import {
  afribapaySubmissionFailureMetadata,
  afribapayStatusLookupFailureMetadata,
  extractAfribapayProviderErrorDetails,
  getAfribapayProviderErrorDetails,
  getAfribapayRoute,
  getAfribapayRouteCatalog,
  isAfribapayStatusLookupNotFound,
  isAfribapayConfigured,
  normalizeAfribapayPayoutPhoneNumber,
  parseAfribapayTaxRate,
  parseAfribapayTransaction,
  resetAfribapayCachesForTests,
  verifyAfribapayWebhookSignature,
  AfribapayApiError,
} from "./afribapay";

test("Afribapay webhook signature verifies the exact raw JSON body", () => {
  const rawBody = Buffer.from('{"status":"SUCCESS","order_id":"order-1"}');
  const key = "unit-test-key";
  const signature = createHmac("sha256", key).update(rawBody).digest("hex");

  assert.equal(verifyAfribapayWebhookSignature(rawBody, signature, key), true);
  assert.equal(verifyAfribapayWebhookSignature(Buffer.from(`${rawBody.toString()} `), signature, key), false);
  assert.equal(verifyAfribapayWebhookSignature(rawBody, "not-a-signature", key), false);
  assert.equal(verifyAfribapayWebhookSignature(rawBody, signature), false);
});

test("Afribapay transaction parser accepts only documented states", () => {
  assert.equal(parseAfribapayTransaction({ status: "PENDING", order_id: "order-1" }).status, "PENDING");
  assert.equal(parseAfribapayTransaction({ status: "success" }).status, "SUCCESS");
  assert.throws(() => parseAfribapayTransaction({ status: "PROCESSING" }), /unknown transaction status/i);
});

test("Afribapay payout status 404 is recorded and stops repeat lookups", () => {
  const checkedAt = new Date("2026-12-08T20:47:25.039Z");
  const metadata = afribapayStatusLookupFailureMetadata(
    { provider: "AFRIBAPAY", afribapayOrderId: "order-1" },
    new AfribapayApiError("not found", 404, "request-1"),
    checkedAt,
  );

  assert.equal(metadata.afribapayStatusLookupStatus, "NOT_FOUND");
  assert.equal(metadata.afribapayStatusLookupHttpStatus, 404);
  assert.equal(metadata.afribapayStatusLookupRequestId, "request-1");
  assert.equal(metadata.afribapayStatusCheckAttemptedAt, checkedAt.toISOString());
  assert.equal(isAfribapayStatusLookupNotFound(metadata), true);
  assert.equal(isAfribapayStatusLookupNotFound({ afribapayStatusLookupHttpStatus: 500 }), false);
});

test("Afribapay API errors preserve exact provider error fields for admin reconciliation", () => {
  assert.deepEqual(
    extractAfribapayProviderErrorDetails({
      request_id: "request-403",
      error: "Forbidden",
      code: "PAYOUT_PERMISSION_REQUIRED",
      message: "Retrait non autorisé pour ce compte",
      api_key: "must-not-be-retained",
      details: { reason: "Missing payout permission", authorization: "must-not-be-retained" },
    }),
    {
      error: "Forbidden",
      code: "PAYOUT_PERMISSION_REQUIRED",
      message: "Retrait non autorisé pour ce compte",
      details: { reason: "Missing payout permission" },
    },
  );

  const error = new AfribapayApiError(
    "Retrait non autorisé pour ce compte",
    403,
    "request-403",
    {
      error: "Forbidden",
      code: "PAYOUT_PERMISSION_REQUIRED",
      message: "Retrait non autorisé pour ce compte",
    },
  );

  assert.deepEqual(getAfribapayProviderErrorDetails(error), {
    error: "Forbidden",
    code: "PAYOUT_PERMISSION_REQUIRED",
    message: "Retrait non autorisé pour ce compte",
  });

  const submission = afribapaySubmissionFailureMetadata(
    { provider: "AFRIBAPAY", afribapayOrderId: "order-1" },
    error,
  );
  assert.equal(submission.afribapaySubmissionStatus, "UNCONFIRMED");
  assert.equal(submission.afribapaySubmissionHttpStatus, 403);
  assert.equal(submission.afribapaySubmissionRequestId, "request-403");
  assert.deepEqual(submission.afribapaySubmissionError, getAfribapayProviderErrorDetails(error));

  const lookup = afribapayStatusLookupFailureMetadata({}, error);
  assert.deepEqual(lookup.afribapayStatusLookupError, getAfribapayProviderErrorDetails(error));
});

test("Afribapay payout phone formatting matches the documented digits-only example", () => {
  assert.equal(normalizeAfribapayPayoutPhoneNumber("77 000 0000"), "770000000");
});

test("Afribapay country tax rates accept percentages and reject invalid values", () => {
  assert.equal(parseAfribapayTaxRate(19.25), 19.25);
  assert.equal(parseAfribapayTaxRate("18"), 18);
  assert.equal(parseAfribapayTaxRate(0), 0);
  assert.equal(parseAfribapayTaxRate(undefined), null);
  assert.equal(parseAfribapayTaxRate(-1), null);
  assert.equal(parseAfribapayTaxRate(101), null);
});

test("Afribapay allows payout for every operator in its current country catalog", async () => {
  const envNames = [
    "AFRIBAPAY_API_USERNAME",
    "AFRIBAPAY_API_KEY",
    "AFRIBAPAY_API_BASE_URL",
  ] as const;
  const previousEnv = Object.fromEntries(envNames.map((name) => [name, process.env[name]]));
  const previousFetch = globalThis.fetch;

  process.env.AFRIBAPAY_API_USERNAME = "unit-test-user";
  process.env.AFRIBAPAY_API_KEY = "unit-test-key";
  process.env.AFRIBAPAY_API_BASE_URL = "https://api.afribapay.test";
  globalThis.fetch = async (input) => {
    const url = String(input);
    if (url.endsWith("/v1/token")) {
      return new Response(JSON.stringify({ data: { access_token: "unit-test-token", expires_in: 3600 } }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }
    if (url.endsWith("/v1/countries")) {
      return new Response(JSON.stringify({
        data: {
          BF: {
            country_name: "Burkina Faso",
            currencies: {
              XOF: {
                operators: [{ operator_code: "wligdicash", operator_name: "Ligdicash", otp_required: 1 }],
              },
            },
          },
          CI: {
            country_name: "Côte d’Ivoire",
            currencies: {
              XOF: {
                operators: [{ operator_code: "djamo", operator_name: "Djamo" }],
              },
            },
          },
        },
      }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }
    throw new Error(`Unexpected Afribapay test request: ${url}`);
  };

  resetAfribapayCachesForTests();
  try {
    const walletDeposit = await getAfribapayRoute("BF", "WLIGDICASH", "XOF", "DEPOSIT");
    const walletWithdrawal = await getAfribapayRoute("BF", "WLIGDICASH", "XOF", "WITHDRAWAL");
    assert.equal(walletDeposit?.supportsPayin, true);
    assert.equal(walletDeposit?.otpMode, "API");
    assert.equal(walletDeposit?.taxRatePercent, 18);
    assert.equal(walletWithdrawal?.supportsPayout, true);

    const djamoWithdrawal = await getAfribapayRoute("CI", "DJAMO", "XOF", "WITHDRAWAL");
    assert.equal(djamoWithdrawal?.providerCode, "djamo");
    assert.equal(djamoWithdrawal?.supportsPayout, true);

    const catalog = await getAfribapayRouteCatalog((country) =>
      country === "BF" || country === "CI" ? "XOF" : undefined,
    );
    assert.deepEqual(
      catalog.map(({ country, operator, supportsPayout }) => ({ country, operator, supportsPayout })),
      [
        { country: "BF", operator: "WLIGDICASH", supportsPayout: true },
        { country: "CI", operator: "DJAMO", supportsPayout: true },
      ],
    );
  } finally {
    globalThis.fetch = previousFetch;
    resetAfribapayCachesForTests();
    for (const name of envNames) {
      const value = previousEnv[name];
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  }
});

test("production roots default only in production and still require credentials", () => {
  const names = [
    "NODE_ENV",
    "AFRIBAPAY_API_USERNAME",
    "AFRIBAPAY_API_KEY",
    "AFRIBAPAY_MERCHANT_KEY",
    "AFRIBAPAY_API_BASE_URL",
    "AFRIBAPAY_PAYOUT_BASE_URL",
    "AFRIBAPAY_CALLBACK_URL",
  ] as const;
  const previous = Object.fromEntries(names.map((name) => [name, process.env[name]]));
  try {
    process.env.NODE_ENV = "development";
    process.env.AFRIBAPAY_API_USERNAME = "test-user";
    process.env.AFRIBAPAY_API_KEY = "test-key";
    process.env.AFRIBAPAY_MERCHANT_KEY = "test-merchant";
    process.env.AFRIBAPAY_CALLBACK_URL = "https://api.yookpay.com/api/ipn/afribapay";
    delete process.env.AFRIBAPAY_API_BASE_URL;
    delete process.env.AFRIBAPAY_PAYOUT_BASE_URL;
    assert.equal(isAfribapayConfigured("DEPOSIT"), false);
    assert.equal(isAfribapayConfigured("WITHDRAWAL"), false);

    process.env.NODE_ENV = "production";
    assert.equal(isAfribapayConfigured("DEPOSIT"), true);
    assert.equal(isAfribapayConfigured("WITHDRAWAL"), true);

    delete process.env.AFRIBAPAY_API_KEY;
    assert.equal(isAfribapayConfigured("DEPOSIT"), false);
  } finally {
    for (const name of names) {
      const value = previous[name];
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  }
});
