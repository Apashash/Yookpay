import test from "node:test";
import assert from "node:assert/strict";
import {
  createRecoveryCodes,
  createTotpSecret,
  createTotpUri,
  decryptTotpSecret,
  encryptTotpSecret,
  getAdminMfaLoginMode,
  isAdminMfaSetupRequired,
  generateTotpCode,
  hashRecoveryCode,
  verifyTotpCode,
} from "./adminTotp";

test("does not block admin login on an unconfigured MFA encryption key", () => {
  assert.equal(getAdminMfaLoginMode(false, false), "skip");
  assert.equal(getAdminMfaLoginMode(false, true), "setup");
  assert.equal(getAdminMfaLoginMode(true, false), "verify");
  assert.equal(getAdminMfaLoginMode(true, true), "verify");
});

test("requires MFA setup only when encryption is available and MFA is not enrolled", () => {
  assert.equal(isAdminMfaSetupRequired(false, false), false);
  assert.equal(isAdminMfaSetupRequired(false, true), true);
  assert.equal(isAdminMfaSetupRequired(true, false), false);
  assert.equal(isAdminMfaSetupRequired(true, true), false);
});

test("generates and validates a time-based authenticator code", () => {
  const secret = createTotpSecret();
  const now = 1_700_000_000_000;
  const code = generateTotpCode(secret, now);
  assert.equal(verifyTotpCode(secret, code, now), true);
  assert.equal(verifyTotpCode(secret, "000000", now), code === "000000");
  assert.match(createTotpUri(secret, "admin@example.com"), /^otpauth:\/\/totp\//);
});

test("encrypts admin TOTP secrets with authenticated encryption", () => {
  const key = Buffer.alloc(32, 7);
  const secret = createTotpSecret();
  const encrypted = encryptTotpSecret(secret, key);
  assert.equal(decryptTotpSecret(encrypted, key), secret);
  assert.throws(() => decryptTotpSecret(`${encrypted.slice(0, -1)}x`, key));
});

test("creates unique, one-time recovery code hashes", () => {
  const { codes, hashes } = createRecoveryCodes();
  assert.equal(codes.length, 8);
  assert.equal(new Set(hashes).size, 8);
  assert.equal(hashes[0], hashRecoveryCode(codes[0]));
});
