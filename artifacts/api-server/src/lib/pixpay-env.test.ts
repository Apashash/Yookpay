import assert from "node:assert/strict";
import { test } from "node:test";
import { initializePixPayEnvironment } from "./pixpay-env";

test("keeps an explicit PixPay production setting", () => {
  const env: NodeJS.ProcessEnv = { PIXPAY_ENV: " production " };

  assert.equal(initializePixPayEnvironment(env), "explicit-production");
  assert.equal(env.PIXPAY_ENV, "production");
});

test("does not override an explicit non-production PixPay setting", () => {
  const env: NodeJS.ProcessEnv = {
    PIXPAY_ENV: "sandbox",
    NODE_ENV: "production",
    APP_URL: "https://backoffice-ashtech.yookpay.com",
    YOOKPAY_DATABASE_DRIVER: "mysql",
    HOSTINGER_MYSQL_DATABASE_URL: "configured",
    PIXPAY_API_KEY_XAF: "configured",
  };

  assert.equal(initializePixPayEnvironment(env), "disabled");
  assert.equal(env.PIXPAY_ENV, "sandbox");
});

test("infers production only from the YookPay Hostinger production configuration", () => {
  const env: NodeJS.ProcessEnv = {
    YOOKPAY_DATABASE_DRIVER: "mysql",
    HOSTINGER_MYSQL_DATABASE_URL: "configured",
    PIXPAY_API_KEY_XAF: "configured",
  };

  assert.equal(initializePixPayEnvironment(env), "hostinger-production-fallback");
  assert.equal(env.PIXPAY_ENV, "production");
});

test("does not infer production for Replit development or incomplete host configuration", () => {
  const replitDevEnv: NodeJS.ProcessEnv = {
    APP_URL: "https://backoffice-ashtech.yookpay.com",
    YOOKPAY_DATABASE_DRIVER: "mysql",
    HOSTINGER_MYSQL_DATABASE_URL: "configured",
    PIXPAY_API_KEY_XAF: "configured",
    REPLIT_DEV_DOMAIN: "workspace.replit.dev",
  };
  const incompleteEnv: NodeJS.ProcessEnv = {
    YOOKPAY_DATABASE_DRIVER: "mysql",
    PIXPAY_API_KEY_XAF: "configured",
  };
  const replitProductionEnv: NodeJS.ProcessEnv = {
    YOOKPAY_DATABASE_DRIVER: "mysql",
    HOSTINGER_MYSQL_DATABASE_URL: "configured",
    PIXPAY_API_KEY_XAF: "configured",
    REPLIT_DOMAINS: "yookpay.replit.app",
  };

  assert.equal(initializePixPayEnvironment(replitDevEnv), "disabled");
  assert.equal(replitDevEnv.PIXPAY_ENV, undefined);
  assert.equal(initializePixPayEnvironment(incompleteEnv), "disabled");
  assert.equal(incompleteEnv.PIXPAY_ENV, undefined);
  assert.equal(initializePixPayEnvironment(replitProductionEnv), "disabled");
  assert.equal(replitProductionEnv.PIXPAY_ENV, undefined);
});
