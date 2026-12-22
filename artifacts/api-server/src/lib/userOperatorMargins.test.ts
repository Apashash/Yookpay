import assert from "node:assert/strict";
import test from "node:test";
import { parseUserOperatorMargin, resolveUserOperatorMargin } from "./userOperatorMargins";

test("a blank personal margin inherits the supplied default", () => {
  assert.equal(parseUserOperatorMargin(null), null);
  assert.equal(resolveUserOperatorMargin(null, 0.025), 0.025);
});

test("a custom zero margin remains a real override", () => {
  assert.equal(parseUserOperatorMargin("0.0000"), 0);
  assert.equal(resolveUserOperatorMargin(0, 0.025), 0);
});

test("valid personal margin values are parsed without replacing them with defaults", () => {
  assert.equal(parseUserOperatorMargin("0.0175"), 0.0175);
  assert.equal(resolveUserOperatorMargin("0.0175", 0.025), 0.0175);
});
