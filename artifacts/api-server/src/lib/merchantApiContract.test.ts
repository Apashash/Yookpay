import assert from "node:assert/strict";
import { test } from "node:test";
import {
  merchantKeyMatchesEndpoint,
  merchantUserIdMatches,
  payinSchema,
  payoutSchema,
  resolveMerchantFeeBreakdown,
  resolvePaymentProvider,
} from "./merchantApiContract";

const payin = {
  user_id: 578965468,
  country: "CM",
  operator: "MTN",
  phone: "237687194830",
  amount: 5000,
};

const payout = {
  user_id: 578965468,
  country: "CM",
  operator: "MTN",
  phone: "237687194830",
  amount: 5000,
};

test("PayIn and Payout require a 9-digit public YookPay user_id", () => {
  for (const schema of [payinSchema, payoutSchema]) {
    assert.equal(schema.safeParse({ ...payin, user_id: undefined }).success, false);
    assert.equal(schema.safeParse({ ...payin, user_id: 0 }).success, false);
    assert.equal(schema.safeParse({ ...payin, user_id: 41 }).success, false);
    assert.equal(schema.safeParse({ ...payin, user_id: 578965468.5 }).success, false);
    assert.equal(schema.safeParse({ ...payin, user_id: "12345" }).success, false);
    assert.equal(schema.safeParse({ ...payin, user_id: "57896546A" }).success, false);
    const parsedNum = schema.safeParse({ ...payin, user_id: 578965468 });
    assert.equal(parsedNum.success, true);
    if (parsedNum.success) assert.equal(parsedNum.data.user_id, "578965468");
    const parsedStr = schema.safeParse({ ...payin, user_id: " 578965468 " });
    assert.equal(parsedStr.success, true);
    if (parsedStr.success) assert.equal(parsedStr.data.user_id, "578965468");
  }
  assert.equal(payinSchema.safeParse(payin).success, true);
  assert.equal(payoutSchema.safeParse(payout).success, true);
});

test("PayIn and Payout accept only HTTPS notification URLs without embedded credentials", () => {
  for (const schema of [payinSchema, payoutSchema]) {
    assert.equal(schema.safeParse({ ...payin, notificationUrl: "https://merchant.example/webhook" }).success, true);
    assert.equal(schema.safeParse({ ...payin, notificationUrl: "http://merchant.example/webhook" }).success, false);
    assert.equal(schema.safeParse({ ...payin, notificationUrl: "javascript:alert(1)" }).success, false);
    assert.equal(schema.safeParse({ ...payin, notificationUrl: "https://user:pass@merchant.example/webhook" }).success, false);
  }
});

test("the submitted 9-digit user_id must match the public account number of the API key owner", () => {
  assert.equal(merchantUserIdMatches("578965468", "578965468"), true);
  assert.equal(merchantUserIdMatches("578965469", "578965468"), false);
  assert.equal(merchantUserIdMatches("578965468", null), false);
  assert.equal(merchantUserIdMatches("578965468", "41"), false);
});

test("PayIn and Payout accept only their matching API key types", () => {
  assert.equal(merchantKeyMatchesEndpoint("payin", "payin"), true);
  assert.equal(merchantKeyMatchesEndpoint("payout", "payout"), true);
  assert.equal(merchantKeyMatchesEndpoint("payout", "payin"), false);
  assert.equal(merchantKeyMatchesEndpoint("payin", "payout"), false);
});

test("the latest configured provider selection takes precedence over fallback", () => {
  let currentSelection = "AFRIBAPAY";
  const resolveCurrentSelection = () => resolvePaymentProvider(currentSelection, "PIXPAY");
  assert.equal(resolveCurrentSelection(), "AFRIBAPAY");
  currentSelection = "MESOMB";
  assert.equal(resolveCurrentSelection(), "MESOMB");
  assert.equal(resolvePaymentProvider(undefined, "MAVIANCE"), "MAVIANCE");
  assert.equal(resolvePaymentProvider("UNKNOWN", "UNKNOWN"), "PIXPAY");
});

test("the latest merchant fee configuration is used without replacing its rules", () => {
  let currentFees = { total: 0.015, providerFee: 0.01, margin: 0.005 };
  const resolveCurrentFees = () => resolveMerchantFeeBreakdown(currentFees, null, undefined);
  assert.deepEqual(resolveCurrentFees(), currentFees);
  currentFees = { total: 0.02, providerFee: 0.012, margin: 0.008 };
  assert.deepEqual(resolveCurrentFees(), currentFees);
  assert.deepEqual(
    resolveMerchantFeeBreakdown(
      { total: 0.02, providerFee: 0.012, margin: 0.008 },
      0.03,
      { total: 0.04, providerFee: 0.02, margin: 0.02 },
    ),
    { total: 0.02, providerFee: 0.012, margin: 0.008 },
  );
  assert.deepEqual(
    resolveMerchantFeeBreakdown(null, 0.018, undefined),
    { total: 0.018, providerFee: 0.018, margin: 0 },
  );
  assert.deepEqual(
    resolveMerchantFeeBreakdown(null, null, { total: 0.025, providerFee: 0.015, margin: 0.01 }),
    { total: 0.025, providerFee: 0.015, margin: 0.01 },
  );
});
