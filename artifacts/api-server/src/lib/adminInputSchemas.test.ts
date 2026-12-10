import assert from "node:assert/strict";
import test from "node:test";
import {
  approveExchangeBodySchema,
  positiveAdminIdSchema,
  rejectExchangeBodySchema,
} from "./adminInputSchemas";

test("admin route identifiers must be complete positive integers", () => {
  assert.equal(positiveAdminIdSchema.safeParse("42").success, true);
  assert.equal(positiveAdminIdSchema.safeParse("42junk").success, false);
  assert.equal(positiveAdminIdSchema.safeParse("-1").success, false);
  assert.equal(positiveAdminIdSchema.safeParse("1.5").success, false);
});

test("exchange approval accepts only bounded positive money with cent precision", () => {
  assert.equal(approveExchangeBodySchema.safeParse({ finalAmount: 1250.25, notes: " Vérifié " }).success, true);
  assert.equal(approveExchangeBodySchema.safeParse({ finalAmount: -1 }).success, false);
  assert.equal(approveExchangeBodySchema.safeParse({ finalAmount: 1250.251 }).success, false);
  assert.equal(approveExchangeBodySchema.safeParse({ finalAmount: Number.POSITIVE_INFINITY }).success, false);
  assert.equal(approveExchangeBodySchema.safeParse({ finalAmount: 10, injected: "ignored" }).success, false);
  assert.equal(approveExchangeBodySchema.safeParse({ notes: "x".repeat(501) }).success, false);
});

test("exchange rejection validates and restricts its body fields", () => {
  assert.equal(rejectExchangeBodySchema.safeParse({ notes: "Motif" }).success, true);
  assert.equal(rejectExchangeBodySchema.safeParse({ notes: 4 }).success, false);
  assert.equal(rejectExchangeBodySchema.safeParse({ notes: "Motif", status: "SUCCESS" }).success, false);
});
