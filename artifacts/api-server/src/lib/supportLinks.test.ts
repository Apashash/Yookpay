import assert from "node:assert/strict";
import test from "node:test";
import { isSafeSupportLink, sanitizePublicSupportLinks } from "./supportLinks";

test("support links accept only HTTPS on the matching official social domain", () => {
  assert.equal(isSafeSupportLink("whatsapp_url", "https://wa.me/237600000000"), true);
  assert.equal(isSafeSupportLink("whatsapp_url", "https://api.whatsapp.com/send?phone=237600000000"), true);
  assert.equal(isSafeSupportLink("telegram_url", "https://t.me/yookpay"), true);
  assert.equal(isSafeSupportLink("facebook_url", "https://www.facebook.com/yookpay"), true);

  assert.equal(isSafeSupportLink("whatsapp_url", "javascript:alert(1)"), false);
  assert.equal(isSafeSupportLink("whatsapp_url", "https://wa.me.attacker.example/"), false);
  assert.equal(isSafeSupportLink("telegram_url", "https://example.com/contact"), false);
  assert.equal(isSafeSupportLink("facebook_url", "http://facebook.com/yookpay"), false);
  assert.equal(isSafeSupportLink("facebook_url", "https://user:password@facebook.com/yookpay"), false);
});

test("phone support accepts safe telephone links and HTTPS pages only", () => {
  assert.equal(isSafeSupportLink("phone_url", "tel:+237600000000"), true);
  assert.equal(isSafeSupportLink("phone_url", "https://yookpay.com/contact"), true);
  assert.equal(isSafeSupportLink("phone_url", "javascript:alert(1)"), false);
  assert.equal(isSafeSupportLink("phone_url", "tel:+237600000000;evil"), false);
});

test("public support output hides unsafe legacy values already stored in the database", () => {
  assert.deepEqual(sanitizePublicSupportLinks({
    whatsapp_url: "javascript:alert(1)",
    facebook_url: "https://facebook.com/yookpay",
    telegram_url: 42,
    phone_url: "tel:+237600000000",
  }), {
    whatsapp_url: "",
    facebook_url: "https://facebook.com/yookpay",
    telegram_url: "",
    phone_url: "tel:+237600000000",
  });
});
