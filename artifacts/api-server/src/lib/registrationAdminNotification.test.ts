import assert from "node:assert/strict";
import { test } from "node:test";
import { formatRegistrationAdminNotification } from "./registrationAdminNotification";

test("formats signup fields in a stable order and keeps user input on one line", () => {
  const message = formatRegistrationAdminNotification({
    name: "Alassa\nNouvelle ligne",
    email: "alassa@example.test",
    phone: "+237 600 000 000",
    country: "CM",
  });

  assert.equal(
    message,
    [
      "👤 Nom : Alassa Nouvelle ligne",
      "📧 Email : alassa@example.test",
      "📞 Téléphone : +237 600 000 000",
      "🌍 Pays : CM",
    ].join("\n"),
  );
});

test("shows a dash for an unavailable phone", () => {
  const message = formatRegistrationAdminNotification({
    name: "Alassa",
    email: "alassa@example.test",
    phone: null,
    country: "CM",
  });

  assert.match(message, /📞 Téléphone : —/);
});
