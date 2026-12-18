import assert from "node:assert/strict";
import { test } from "node:test";
import {
  createAuthSessionId,
  hashAuthSessionId,
  isAuthSessionRecordActive,
  isValidAuthSessionId,
} from "./authSessionUtils";

test("session identifiers are unpredictable-format values and only their hashes are stored", () => {
  const sessionId = createAuthSessionId();
  const hash = hashAuthSessionId(sessionId);

  assert.equal(isValidAuthSessionId(sessionId), true);
  assert.equal(hash.length, 64);
  assert.notEqual(hash, sessionId);
  assert.notEqual(createAuthSessionId(), sessionId);
  assert.equal(isValidAuthSessionId("legacy-session"), false);
});

test("only an unexpired record for the same user and session is active", () => {
  const now = 1_800_000_000_000;
  const sessionId = createAuthSessionId();
  const record = {
    userId: 42,
    sessionHash: hashAuthSessionId(sessionId),
    expiresAt: new Date(now + 60_000),
  };

  assert.equal(isAuthSessionRecordActive(record, 42, sessionId, now), true);
  assert.equal(isAuthSessionRecordActive(record, 43, sessionId, now), false);
  assert.equal(isAuthSessionRecordActive(record, 42, createAuthSessionId(), now), false);
  assert.equal(isAuthSessionRecordActive({ ...record, expiresAt: new Date(now) }, 42, sessionId, now), false);
  assert.equal(isAuthSessionRecordActive(undefined, 42, sessionId, now), false);
});
