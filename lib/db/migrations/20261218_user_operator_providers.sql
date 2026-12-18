ALTER TABLE user_operator_fees
  ADD COLUMN IF NOT EXISTS provider_deposit VARCHAR(20) NULL,
  ADD COLUMN IF NOT EXISTS provider_withdrawal VARCHAR(20) NULL;
