CREATE TABLE IF NOT EXISTS conversion_fee_rules (
  id INT NOT NULL AUTO_INCREMENT,
  pair VARCHAR(20) NOT NULL,
  provider_fee_rate DECIMAL(6,4) NOT NULL DEFAULT 0,
  yookpay_margin_rate DECIMAL(6,4) NOT NULL DEFAULT 0,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  PRIMARY KEY (id),
  UNIQUE KEY conversion_fee_rules_pair_uq (pair)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO conversion_fee_rules (pair, provider_fee_rate, yookpay_margin_rate) VALUES
  ('XAF:XAF', 0.0000, 0.0000),
  ('XOF:XOF', 0.0000, 0.0000),
  ('XAF:XOF', 0.0100, 0.0100),
  ('XOF:XAF', 0.0100, 0.0100),
  ('CDF:CFA', 0.0300, 0.0200),
  ('CFA:CDF', 0.0300, 0.0200),
  ('CFA:USDT', 0.0100, 0.0100),
  ('USDT:CFA', 0.0100, 0.0100);
