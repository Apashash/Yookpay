import assert from "node:assert/strict";
import { test } from "node:test";
import { getDomainRedirect } from "./domains";

test("notifications route opens on the user panel from the public domain", () => {
  assert.deepEqual(getDomainRedirect("public", "/notifications"), {
    target: "user",
    path: "/notifications",
  });
});

test("new password route opens on the user panel from the public domain", () => {
  assert.deepEqual(getDomainRedirect("public", "/reset-password/new-password"), {
    target: "user",
    path: "/reset-password/new-password",
  });
});

test("admin notification routes stay on the admin panel", () => {
  assert.deepEqual(getDomainRedirect("user", "/admin/notifications"), {
    target: "admin",
    path: "/admin/notifications",
  });
});

test("admin accounts on the user portal open the admin notification inbox", () => {
  assert.deepEqual(getDomainRedirect("user", "/notifications", "ADMIN"), {
    target: "admin",
    path: "/admin/notifications",
  });
});

test("admin accounts on the user portal open the admin panel instead of the user dashboard", () => {
  assert.deepEqual(getDomainRedirect("user", "/dashboard", "ADMIN"), {
    target: "admin",
    path: "/admin",
  });
});
