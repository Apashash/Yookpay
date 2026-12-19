import { pgQuery } from "@workspace/db";
import { dispatchTelegramAdminNotification } from "./telegramBot";

export async function createNotification(
  userId: number,
  type: "DEPOSIT" | "WITHDRAWAL" | "PAYMENT_LINK" | "EXCHANGE" | "SYSTEM" | "KYC",
  title: string,
  body: string,
  transactionId?: number | null,
): Promise<void> {
  try {
    await pgQuery(
      `INSERT INTO notifications (user_id, type, title, body, transaction_id)
       VALUES ($1, $2, $3, $4, $5)`,
      [userId, type, title, body, transactionId ?? null],
    );
  } catch {
    // Non-blocking: notification failure must never break a transaction
  }
}

export async function createAdminNotification(
  type: "USER_REGISTERED" | "DEPOSIT" | "WITHDRAWAL" | "EXCHANGE" | "KYC",
  title: string,
  body: string,
  transactionId?: number | null,
): Promise<void> {
  try {
    await pgQuery(
      `INSERT INTO notifications (user_id, type, title, body, transaction_id)
       SELECT id, $1, $2, $3, $4
       FROM users
       WHERE role = 'ADMIN' AND status = 'ACTIVE'`,
      [type, title, body, transactionId ?? null],
    );
    void dispatchTelegramAdminNotification(type, title, body, transactionId ?? undefined).catch(() => {});
  } catch {
    // Admin notifications must never interrupt the user action that created them.
  }
}
