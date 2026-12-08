import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { test } from "node:test";
import {
  buildMeSombAuthorization,
  checkMeSombTransactions,
  createMeSombCollect,
  createMeSombPayout,
  getMeSombWebhookSignatureFailure,
  getMeSombAvailableCountries,
  getMeSombDocumentedCountries,
  getMeSombService,
  getMeSombServiceForRoute,
  isMeSombDefinitiveFailure,
  MeSombApiError,
  meSombFinalStatus,
  normalizeMeSombPhone,
  verifyMeSombWebhookSignature,
} from "./mesomb";

test("MeSomb maps only documented country and operator values", () => {
  assert.equal(getMeSombService("CM", "MTN"), "MTN");
  assert.equal(getMeSombService("CM", "ORANGE"), "ORANGE");
  assert.equal(getMeSombService("CI", "WAVE"), "WAVE");
  assert.equal(getMeSombService("TZ", "HALO_PESA"), "HALOTEL");
  assert.equal(getMeSombService("TZ", "TIGO_PESA"), "YAS");
  assert.equal(getMeSombService("TZ", "VOD"), "VODACOM");
  assert.equal(getMeSombService("MW", "TNM"), "TNM");
  assert.equal(getMeSombService("ZM", "ZAMTEL"), "ZAMTEL");
  assert.equal(getMeSombService("GH", "MTN"), null);
  assert.equal(getMeSombService("CM", "SWYCHPE"), null);
  assert.equal(getMeSombService("CM", "TIGO_PESA"), null);
  assert.equal(getMeSombService("US", "MTN"), null);
});

test("MeSomb country list follows the documented payment country enum", () => {
  assert.deepEqual(getMeSombDocumentedCountries(), [
    "CM", "NG", "BJ", "BF", "CG", "CD", "GA", "CI",
    "MW", "RW", "SN", "SL", "TZ", "UG", "ZM", "KE",
  ]);
});

test("MeSomb signs POST bodies with SHA-256 and includes required headers", () => {
  const signed = buildMeSombAuthorization({
    method: "POST",
    url: new URL("https://api.mesomb.com/v1.1/payment/collect/"),
    date: "1760000000000",
    nonce: "unique-request-nonce",
    applicationKey: "application",
    accessKey: "access",
    secretKey: "secret",
    body: {
      amount: 100,
      payer: "670000000",
      nonce: "unique-request-nonce",
      mode: "asynchronous",
      trxID: "YP123",
    },
    transactionId: "YP123",
    operationMode: "asynchronous",
  });

  assert.match(signed.authorization, /^HMAC-SHA256 Credential=access\/\d{8}\/payment\/mesomb_request,/);
  assert.match(signed.authorization, /Signature=[0-9a-f]{64}$/);
  assert.equal(
    signed.signedHeaders,
    "content-type;host;x-mesomb-application;x-mesomb-date;x-mesomb-environment;x-mesomb-nonce;x-mesomb-operationmode;x-mesomb-trxid",
  );
  assert.match(signed.canonicalRequest, /^POST\n\/v1\.1\/payment\/collect\/\n\n/);
  assert.match(signed.canonicalRequest, /x-mesomb-environment:live/);
});

test("MeSomb collect and payout requests carry documented nonce, mode and external ID", async () => {
  const credentialKeys = [
    "MESOMB_APPLICATION_KEY",
    "MESOMB_ACCESS_KEY",
    "MESOMB_SECRET_KEY",
  ] as const;
  const previousCredentials = credentialKeys.map((key) => process.env[key]);
  const originalFetch = globalThis.fetch;
  const requests: Array<{ url: string; body: Record<string, unknown>; headers: Headers }> = [];
  let returnError = false;

  credentialKeys.forEach((key, index) => {
    process.env[key] = `test-mesomb-credential-${index}`;
  });
  globalThis.fetch = async (input, init) => {
    const headers = new Headers(init?.headers);
    const body = JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>;
    requests.push({ url: String(input), body, headers });
    if (returnError) {
      return new Response(JSON.stringify({
        code: "invalid_route",
        details: "This payment route is not active.",
        diagnostic_code: "ROUTE_DISABLED",
      }), {
        status: 400,
        headers: { "X-MeSomb-Request-Id": "mesomb-request-123" },
      });
    }
    return new Response(JSON.stringify({
      success: true,
      transaction: { status: "PENDING" },
    }), { status: 200 });
  };

  try {
    assert.ok((await getMeSombAvailableCountries()).includes("CM"));
    assert.equal(await getMeSombServiceForRoute("CM", "ORANGE"), "ORANGE");
    assert.equal(await getMeSombServiceForRoute("CM", "MTN"), "MTN");
    assert.equal(await getMeSombServiceForRoute("CM", "SWYCHPE"), null);
    await createMeSombCollect({
      amount: 200,
      service: "ORANGE",
      country: "CM",
      currency: "XAF",
      phone: "670000000",
      reference: "YP-COLLECT-1",
    });
    await createMeSombPayout({
      amount: 150,
      service: "ORANGE",
      country: "CM",
      currency: "XAF",
      phone: "670000000",
      reference: "YP-PAYOUT-1",
    });
    await checkMeSombTransactions("YP-STATUS-1");

    assert.equal(new URL(requests[0].url).pathname, "/v1.1/payment/collect/");
    assert.equal(requests[0].body.mode, "asynchronous");
    assert.equal(requests[0].body.trxID, "YP-COLLECT-1");
    assert.equal(requests[0].body.nonce, requests[0].headers.get("x-mesomb-nonce"));
    assert.equal(requests[0].headers.get("x-mesomb-environment"), "live");
    assert.match(requests[0].headers.get("authorization") ?? "", /x-mesomb-environment/);
    assert.equal(requests[0].headers.get("x-mesomb-operationmode"), "asynchronous");
    assert.equal(requests[0].headers.get("x-mesomb-trxid"), "YP-COLLECT-1");
    assert.equal(requests[0].body.amount_currency, undefined);

    assert.equal(new URL(requests[1].url).pathname, "/v1.1/payment/deposit/");
    assert.equal(requests[1].body.mode, "asynchronous");
    assert.equal(requests[1].body.trxID, "YP-PAYOUT-1");
    assert.equal(requests[1].body.receiver, "670000000");
    assert.equal(requests[1].headers.get("x-mesomb-environment"), "live");

    assert.equal(new URL(requests[2].url).pathname, "/v1.1/payment/transactions/check/");
    assert.equal(requests[2].headers.get("x-mesomb-environment"), "live");

    returnError = true;
    await assert.rejects(
      createMeSombCollect({
        amount: 200,
        service: "ORANGE",
        country: "CM",
        currency: "XAF",
        phone: "670000000",
        reference: "YP-COLLECT-ERROR",
      }),
      (error: unknown) => {
        assert.ok(error instanceof MeSombApiError);
        assert.equal(error.message, "This payment route is not active.");
        assert.equal(error.code, "invalid_route");
        assert.equal(error.diagnosticCode, "ROUTE_DISABLED");
        assert.equal(error.requestId, "mesomb-request-123");
        return true;
      },
    );
  } finally {
    globalThis.fetch = originalFetch;
    credentialKeys.forEach((key, index) => {
      if (previousCredentials[index] === undefined) delete process.env[key];
      else process.env[key] = previousCredentials[index];
    });
  }
});

test("MeSomb check requests support a signed GET without a nonce", () => {
  const signed = buildMeSombAuthorization({
    method: "GET",
    url: new URL("https://api.mesomb.com/v1.1/payment/transactions/check/?ids=YP123&source=EXTERNAL"),
    date: "1760000000",
    nonce: "",
    applicationKey: "application",
    accessKey: "access",
    secretKey: "secret",
  });

  assert.equal(
    signed.signedHeaders,
    "host;x-mesomb-application;x-mesomb-date;x-mesomb-environment",
  );
  assert.match(signed.canonicalRequest, /\nids=YP123&source=EXTERNAL\n/);
});

test("MeSomb normalizes international phone numbers to local digits", () => {
  assert.equal(normalizeMeSombPhone("+237 687 19 48 30", "CM"), "687194830");
  assert.equal(normalizeMeSombPhone("00237 687 19 48 30", "CM"), "687194830");
  assert.equal(normalizeMeSombPhone("670000000", "CM"), "670000000");
  assert.throws(() => normalizeMeSombPhone("123", "CM"), /numéro local valide/);
});

test("MeSomb final states settle only after explicit success or failure", () => {
  assert.equal(meSombFinalStatus("SUCCESS"), "SUCCESS");
  assert.equal(meSombFinalStatus("succeeded"), "SUCCESS");
  assert.equal(meSombFinalStatus("REFUNDED"), "FAILED");
  assert.equal(meSombFinalStatus("WAITING_VALIDATION"), null);
  assert.equal(meSombFinalStatus("COLLECTED"), null);
});

test("MeSomb webhook verification checks the timestamp and raw-body signature", () => {
  const secret = "whsec_test";
  const timestamp = "1760000000";
  const rawBody = Buffer.from(JSON.stringify({
    id: "verification-event",
    event_type: "webhook.verification",
    object_type: "webhook",
    api_version: "v2",
    created_at: "2026-12-08T06:05:22Z",
    livemode: true,
    data: { object: { challenge: "verification-event" } },
  }));
  const signature = createHmac("sha256", secret)
    .update(`${timestamp}.${rawBody.toString("utf8")}`)
    .digest("hex");
  const input = {
    rawBody,
    signatureHeader: `t=${timestamp},v1=${signature}`,
    timestampHeader: timestamp,
    secret,
    nowSeconds: Number(timestamp),
  };

  assert.equal(verifyMeSombWebhookSignature(input), true);
  assert.equal(getMeSombWebhookSignatureFailure(input), null);
  assert.equal(verifyMeSombWebhookSignature({ ...input, rawBody: Buffer.from("{}") }), false);
  assert.equal(
    getMeSombWebhookSignatureFailure({ ...input, rawBody: Buffer.from("{}") }),
    "signature_mismatch",
  );
  assert.equal(verifyMeSombWebhookSignature({ ...input, timestampHeader: "1760000001" }), false);
  assert.equal(
    verifyMeSombWebhookSignature({ ...input, nowSeconds: Number(timestamp) + 301 }),
    false,
  );
  assert.equal(
    getMeSombWebhookSignatureFailure({ ...input, signatureHeader: undefined }),
    "missing_signature_header",
  );
  assert.equal(
    getMeSombWebhookSignatureFailure({ ...input, timestampHeader: "1760000001" }),
    "timestamp_mismatch",
  );
  assert.equal(
    getMeSombWebhookSignatureFailure({ ...input, nowSeconds: Number(timestamp) + 301 }),
    "timestamp_outside_tolerance",
  );
});

test("MeSomb distinguishes explicit client rejection from uncertain failures", () => {
  assert.equal(isMeSombDefinitiveFailure(new MeSombApiError("bad request", 400)), true);
  assert.equal(isMeSombDefinitiveFailure(new MeSombApiError("timeout", 408)), false);
  assert.equal(isMeSombDefinitiveFailure(new MeSombApiError("conflict", 409)), false);
  assert.equal(isMeSombDefinitiveFailure(new MeSombApiError("gateway", 502)), false);
  assert.equal(isMeSombDefinitiveFailure(new Error("network failure")), false);
});
