-- Hostinger MySQL only. Assign a stable public nine-digit account number to every user.
-- Internal users.id values and all foreign keys remain unchanged.

ALTER TABLE users
  ADD COLUMN account_number VARCHAR(9) NULL AFTER id;

-- The multiplier is coprime to the 900,000,000-number range, so existing
-- auto-increment IDs map to distinct nine-digit values within that range.
UPDATE users
SET account_number = CAST(100000000 + MOD(id * 1009, 900000000) AS CHAR)
WHERE account_number IS NULL;

ALTER TABLE users
  MODIFY COLUMN account_number VARCHAR(9) NOT NULL;

CREATE UNIQUE INDEX users_account_number_uq ON users (account_number);
