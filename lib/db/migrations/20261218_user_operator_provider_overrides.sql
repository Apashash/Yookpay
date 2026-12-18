CREATE TABLE IF NOT EXISTS user_operator_provider_overrides (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  country VARCHAR(2) NOT NULL,
  operator VARCHAR(20) NOT NULL,
  type VARCHAR(20) NOT NULL,
  provider VARCHAR(20) NOT NULL,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  CONSTRAINT user_operator_provider_override_uq UNIQUE (user_id, country, operator, type),
  CONSTRAINT user_operator_provider_override_user_fk
    FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
