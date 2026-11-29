import assert from "node:assert/strict";
import { test } from "node:test";
import { getWalletBalances } from "./wallet-balances";

test("separates available and locked wallet balances", () => {
  assert.deepEqual(getWalletBalances(1000, 250), {
    total: 1000,
    available: 750,
    pending: 250,
  });
});

test("shows the full balance as available when nothing is locked", () => {
  assert.deepEqual(getWalletBalances(1250, 0), {
    total: 1250,
    available: 1250,
    pending: 0,
  });
});

test("adds pending deposits without reducing the available wallet balance", () => {
  assert.deepEqual(getWalletBalances(188, 0, 100), {
    total: 188,
    available: 188,
    pending: 100,
  });
});

test("combines pending deposits with funds already locked for settlement", () => {
  assert.deepEqual(getWalletBalances(1000, 250, 100), {
    total: 1000,
    available: 750,
    pending: 350,
  });
});

test("clamps invalid negative or excessive locked amounts safely", () => {
  assert.deepEqual(getWalletBalances(500, 900), {
    total: 500,
    available: 0,
    pending: 500,
  });
  assert.deepEqual(getWalletBalances(500, -10), {
    total: 500,
    available: 500,
    pending: 0,
  });
});
