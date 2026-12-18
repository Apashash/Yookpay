import assert from "node:assert/strict";
import test from "node:test";
import { resolveProviderFeeRate } from "./globalOperatorFees";

test("a saved provider fee is independent of another provider's route fee", () => {
  const rate = resolveProviderFeeRate({
    provider: "AFRIBAPAY",
    defaultProvider: "PAWAPAY",
    savedProviderFee: 0.02,
    legacyProviderFee: 0.025,
    fallbackProviderFee: 0.015,
  });

  assert.equal(rate, 0.02);
});

test("an unconfigured global provider keeps its migrated legacy fee", () => {
  const rate = resolveProviderFeeRate({
    provider: "PAWAPAY",
    defaultProvider: "PAWAPAY",
    savedProviderFee: undefined,
    legacyProviderFee: 0.025,
    fallbackProviderFee: 0.015,
  });

  assert.equal(rate, 0.025);
});

test("a newly selected provider starts from the route default, not another provider's fee", () => {
  const rate = resolveProviderFeeRate({
    provider: "AFRIBAPAY",
    defaultProvider: "PAWAPAY",
    savedProviderFee: undefined,
    legacyProviderFee: 0.025,
    fallbackProviderFee: 0.015,
  });

  assert.equal(rate, 0.015);
});
