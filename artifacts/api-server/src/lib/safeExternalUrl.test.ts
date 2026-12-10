import assert from "node:assert/strict";
import test from "node:test";
import { safeHttpsLinkForDisplay } from "./safeExternalUrl";

test("safe external link display permits HTTPS and suppresses active or private URLs", () => {
  assert.equal(safeHttpsLinkForDisplay("https://example.com/company"), "https://example.com/company");
  assert.equal(safeHttpsLinkForDisplay("javascript:alert(1)"), null);
  assert.equal(safeHttpsLinkForDisplay("http://example.com/company"), null);
  assert.equal(safeHttpsLinkForDisplay("https://user:pass@example.com/company"), null);
  assert.equal(safeHttpsLinkForDisplay("https://localhost/company"), null);
  assert.equal(safeHttpsLinkForDisplay("https://192.168.1.1/company"), null);
  assert.equal(safeHttpsLinkForDisplay("https://127.0.0.1/company"), null);
});
