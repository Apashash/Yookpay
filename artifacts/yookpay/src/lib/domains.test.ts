import assert from "node:assert/strict";
import { test } from "node:test";
import { getDomainRedirect, getSurfaceUrl } from "./domains";

test("notifications route opens on the user panel from the public domain", () => {
  assert.deepEqual(getDomainRedirect("public", "/notifications"), {
    target: "user",
    path: "/notifications",
  });
});

test("new password route opens on the user panel from the public domain", () => {
  assert.deepEqual(
    getDomainRedirect("public", "/reset-password/new-password"),
    {
      target: "user",
      path: "/reset-password/new-password",
    },
  );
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

test("admins can explicitly switch to the user portal", () => {
  assert.equal(getDomainRedirect("user", "/dashboard", "ADMIN", true), null);
  assert.equal(getDomainRedirect("user", "/transactions", "ADMIN", true), null);
});

test("explicit user portal selection does not expose admin routes on the user host", () => {
  assert.deepEqual(getDomainRedirect("user", "/admin", "ADMIN", true), {
    target: "admin",
    path: "/admin",
  });
});

test("admin user-space link opens the user portal with an explicit selection", () => {
  assert.equal(
    getSurfaceUrl(
      "user",
      "/dashboard?portal=user",
      "ashtech-backadmin.yookpay.com",
      "https://ashtech-backadmin.yookpay.com",
    ),
    "https://backoffice-ashtech.yookpay.com/dashboard?portal=user",
  );
});

test("surface links reject paths that try to change the destination host", () => {
  assert.throws(
    () =>
      getSurfaceUrl(
        "user",
        "//evil.example/path",
        "ashtech-backadmin.yookpay.com",
        "https://ashtech-backadmin.yookpay.com",
      ),
    /Invalid app redirect destination/,
  );
});
