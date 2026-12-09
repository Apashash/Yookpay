-- Hostinger MySQL only. This additive change enables per-merchant webhook signing keys.
-- Back up the database, then execute this file once before deploying code that uses the column.
ALTER TABLE users
  ADD COLUMN webhook_secret_version INT NOT NULL DEFAULT 0 AFTER webhook_url;
