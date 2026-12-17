import assert from "node:assert/strict";
import test from "node:test";
import { getTelegramReportStart } from "./telegramBotReports";

test("Telegram report periods use the Africa/Douala local calendar", () => {
  const now = new Date("2026-12-17T10:00:00.000Z");

  assert.equal(
    getTelegramReportStart("today", now).toISOString(),
    "2026-12-16T23:00:00.000Z",
  );
  assert.equal(
    getTelegramReportStart("week", now).toISOString(),
    "2026-12-13T23:00:00.000Z",
  );
  assert.equal(
    getTelegramReportStart("month", now).toISOString(),
    "2026-11-30T23:00:00.000Z",
  );
});
