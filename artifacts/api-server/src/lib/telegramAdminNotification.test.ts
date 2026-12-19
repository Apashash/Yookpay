import assert from "node:assert/strict";
import test from "node:test";
import {
  formatTelegramTransactionAlert,
  type TelegramAdminTransactionDetails,
} from "./telegramAdminNotification";

const baseTransaction: TelegramAdminTransactionDetails = {
  type: "DEPOSIT",
  status: "SUCCESS",
  amount: "20000",
  fee: "400",
  netAmount: "19600",
  currency: "XAF",
  country: "CM",
  operator: "MTN",
  phone: "237600000001",
  reference: "YP-REF-123",
  providerReference: "PROVIDER-REF-456",
  pixTransactionId: null,
  metadata: {
    source: "API",
    provider: "AFRIBAPAY",
    merchantReference: "SHOP-ORDER-99",
    customerName: "<Client & Payeur>",
    customerEmail: "payer@example.com",
    customerPhone: "237600000001",
    paymentMethod: "Mobile Money",
    webhookUrl: "https://private.example/webhook",
    apiKeyId: "must-not-appear",
  },
  createdAt: "2026-12-18T14:30:00.000Z",
  updatedAt: "2026-12-18T14:31:00.000Z",
  accountNumber: "123456789",
  accountName: "Marchand YookPay",
  accountEmail: "merchant@example.com",
  accountPhone: "237600000002",
  accountCountry: "CM",
};

test("deposit Telegram alert includes payment, references and both parties", () => {
  const message = formatTelegramTransactionAlert("DEPOSIT", baseTransaction);

  assert.match(message, /PAIEMENT REÇU \/ DÉPÔT CONFIRMÉ/);
  assert.match(message, /Type : Dépôt via API/);
  assert.match(message, /Montant crédité : 19 600 XAF/);
  assert.match(message, /Site marchand : SHOP-ORDER-99/);
  assert.match(message, /YookPay : <code>YP-REF-123<\/code>/);
  assert.match(message, /Fournisseur : <code>PROVIDER-REF-456<\/code>/);
  assert.match(message, /EXPÉDITEUR \(PAYEUR\)/);
  assert.match(message, /&lt;Client &amp; Payeur&gt;/);
  assert.match(message, /BÉNÉFICIAIRE/);
  assert.match(message, /merchant@example\.com/);
  assert.doesNotMatch(message, /private\.example|must-not-appear/);
});

test("withdrawal Telegram alert shows the wallet debit and the payout beneficiary", () => {
  const message = formatTelegramTransactionAlert("WITHDRAWAL", {
    ...baseTransaction,
    type: "WITHDRAWAL",
    status: "PENDING",
    amount: "19600",
    netAmount: "18816",
    fee: "784",
    metadata: {
      source: "API",
      provider: "AFRIBAPAY",
      walletDebit: "19600",
      requestedAmount: "19600",
      beneficiaryName: "Bénéficiaire test",
      beneficiaryPhone: "237699000111",
    },
  });

  assert.match(message, /RETRAIT EN COURS/);
  assert.match(message, /En attente de confirmation du fournisseur/);
  assert.match(message, /Montant net : 18 816 XAF/);
  assert.match(message, /Wallet débité : 19 600 XAF/);
  assert.match(message, /Nom : Bénéficiaire test/);
  assert.match(message, /Téléphone : 237699000111/);
});
