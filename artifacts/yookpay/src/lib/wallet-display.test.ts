import assert from "node:assert/strict";
import { test } from "node:test";
import { getVisibleWallets, type WalletDisplayItem } from "./wallet-display";

const wallets: WalletDisplayItem[] = [
  { id: 1, country: "CM", currency: "XAF", balance: 0 },
  { id: 2, country: "BJ", currency: "XOF", balance: 0 },
  { id: 3, country: "CG", currency: "XAF", balance: 250 },
  { id: 4, country: "SN", currency: "XOF", balance: 0, lockedBalance: 50 },
  { id: 5, country: "GA", currency: "XAF", balance: 0, pendingBalance: 100 },
];

test("shows the primary wallet even when empty and other wallets once funded", () => {
  assert.deepEqual(
    getVisibleWallets(wallets, "CM").map((wallet) => wallet.id),
    [3, 1, 4, 5],
  );
});

test("does not show unfunded non-primary wallets", () => {
  assert.deepEqual(
    getVisibleWallets(wallets, "CM").some((wallet) => wallet.id === 2),
    false,
  );
});

test("shows every wallet, including empty ones, when requested", () => {
  assert.deepEqual(
    getVisibleWallets(wallets, "CM", true).map((wallet) => wallet.id),
    [3, 1, 2, 4, 5],
  );
});
