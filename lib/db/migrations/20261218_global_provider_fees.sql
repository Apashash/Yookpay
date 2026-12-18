CREATE TABLE IF NOT EXISTS global_provider_fees (
  id INT NOT NULL AUTO_INCREMENT,
  country VARCHAR(5) NOT NULL,
  operator VARCHAR(30) NOT NULL,
  provider VARCHAR(30) NOT NULL,
  transaction_type VARCHAR(20) NOT NULL,
  provider_fee DECIMAL(6,4) NOT NULL,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  PRIMARY KEY (id),
  UNIQUE KEY global_provider_fees_route_uq (country, operator, provider, transaction_type),
  KEY global_provider_fees_provider_idx (provider)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
