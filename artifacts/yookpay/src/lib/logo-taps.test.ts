import assert from "node:assert/strict";
import { test } from "node:test";
import { recordLogoTap, type LogoTapState } from "./logo-taps";

test("opens only on the fifth rapid administrator tap, then resets", () => {
  let state: LogoTapState | null = null;
  for (let index = 0; index < 5; index++) {
    state = recordLogoTap(state, "ADMIN", index * 200);
    assert.equal(state.openPanel, index === 4);
  }
  state = recordLogoTap(state, "ADMIN", 1000);
  assert.equal(state.count, 1);
  assert.equal(state.openPanel, false);
});

test("does nothing for non-administrators or missing sessions", () => {
  for (const role of ["USER", undefined]) {
    let state: LogoTapState | null = null;
    for (let index = 0; index < 100; index++) {
      state = recordLogoTap(state, role, index * 100);
      assert.equal(state.openPanel, false);
      assert.equal(state.count, 0);
    }
  }
});

test("restarts after a pause or an overly long sequence", () => {
  let state: LogoTapState | null = recordLogoTap(null, "ADMIN", 0);
  state = recordLogoTap(state, "ADMIN", 701);
  assert.equal(state.count, 1);

  state = null;
  for (let index = 0; index < 5; index++) {
    state = recordLogoTap(state, "ADMIN", index * 650);
  }
  assert.equal(state.openPanel, false);
  assert.equal(state.count, 1);
});

test("clears partial administrator taps when the role changes", () => {
  let state = recordLogoTap(null, "ADMIN", 0);
  state = recordLogoTap(state, "USER", 100);
  state = recordLogoTap(state, "ADMIN", 200);
  assert.equal(state.count, 1);
  assert.equal(state.openPanel, false);
});
