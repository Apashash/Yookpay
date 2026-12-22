ALTER TABLE `user_operator_fees`
  MODIFY COLUMN `margin_deposit` DECIMAL(6,4) NULL DEFAULT NULL,
  MODIFY COLUMN `margin_withdrawal` DECIMAL(6,4) NULL DEFAULT NULL;
