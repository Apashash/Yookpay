import assert from "node:assert/strict";
import { test } from "node:test";
import {
  merchantKeyMatchesEndpoint,
  merchantCryptoDepositSchema,
  merchantCryptoWithdrawalSchema,
  merchantUserIdMatches,
  payinSchema,
  payoutSchema,
  resolveMerchantFeeBreakdown,
  resolveMerchantNotificationUrl,
  resolveMerchantSiteReference,
  resolvePaymentProvider,
  validateMerchantRequiredFields,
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

const cryptoDeposit = {
  user_id: "578965468",
  amountUsdt: "25.00",
  networkCode: "USDT.TRC20",
  reference: "CRYPTO-ORDER-42",
  name: "Jane Doe",
  email: "jane@example.com",
  notificationUrl: "https://merchant.example/webhooks/yookpay",
};

const cryptoWithdrawal = {
  user_id: 578965468,
  amountUsdt: 10,
  address: "TExampleCryptoDestinationAddress11111",
  networkCode: "USDT.TRC20",
  reference: "CRYPTO-PAYOUT-42",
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

test("merchant crypto requests require a public account ID, positive amount, network, and order reference", () => {
  assert.equal(merchantCryptoDepositSchema.safeParse(cryptoDeposit).success, true);
  assert.equal(merchantCryptoWithdrawalSchema.safeParse(cryptoWithdrawal).success, true);
  for (const field of ["user_id", "amountUsdt", "networkCode", "reference", "name", "email"]) {
    const invalid = { ...cryptoDeposit, [field]: undefined };
    assert.equal(merchantCryptoDepositSchema.safeParse(invalid).success, false, `deposit ${field}`);
  }
  for (const field of ["user_id", "amountUsdt", "address", "networkCode", "reference"]) {
    const invalid = { ...cryptoWithdrawal, [field]: undefined };
    assert.equal(merchantCryptoWithdrawalSchema.safeParse(invalid).success, false, `withdrawal ${field}`);
  }
  for (const amountUsdt of ["0", "-1", "1.001", "1e3", 0, -1, 1.001]) {
    assert.equal(merchantCryptoDepositSchema.safeParse({ ...cryptoDeposit, amountUsdt }).success, false, `amount ${amountUsdt}`);
  }
});

test("merchant crypto requests accept only HTTPS notification URLs and bounded addresses", () => {
  assert.equal(
    merchantCryptoDepositSchema.safeParse({ ...cryptoDeposit, notificationUrl: "http://merchant.example/hook" }).success,
    false,
  );
  assert.equal(
    merchantCryptoWithdrawalSchema.safeParse({ ...cryptoWithdrawal, address: "short" }).success,
    false,
  );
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

test("payin and payout accept webhook URL and site reference aliases and fall back to account webhook", () => {
  const parsedPayin = payinSchema.parse({
    ...payin,
    webhook_url: "https://merchant.example/hooks/yookpay",
    reference: "SITE-ORDER-42",
  });
  assert.equal(
    resolveMerchantNotificationUrl(parsedPayin, "https://merchant.example/default-hook"),
    "https://merchant.example/hooks/yookpay",
  );
  assert.equal(resolveMerchantSiteReference(parsedPayin, parsedPayin.metadata), "SITE-ORDER-42");

  const parsedFallback = payinSchema.parse({
    ...payin,
    metadata: { orderId: "CMD-99" },
  });
  assert.equal(
    resolveMerchantNotificationUrl(parsedFallback, "https://merchant.example/default-hook"),
    "https://merchant.example/default-hook",
  );
  assert.equal(resolveMerchantSiteReference(parsedFallback, parsedFallback.metadata), "CMD-99");
});

test("merchant site reference is required and webhook URL is required when account has none", () => {
  assert.match(
    validateMerchantRequiredFields({ merchantSiteReference: null, notificationUrl: "https://merchant.example/hook" }) ?? "",
    /référence/i,
  );
  assert.match(
    validateMerchantRequiredFields({ merchantSiteReference: "CMD-42", notificationUrl: null }) ?? "",
    /notificationUrl/i,
  );
  assert.equal(
    validateMerchantRequiredFields({ merchantSiteReference: "CMD-42", notificationUrl: "https://merchant.example/hook" }),
    null,
  );
});
