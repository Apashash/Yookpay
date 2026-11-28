-- Hostinger MySQL production migration.
-- The auth_tokens table exists in the Drizzle schema but is not present on this
-- production database yet. Password reset uses the existing purpose/token_hash
-- design; no password or raw reset token is stored in this table.
CREATE TABLE auth_tokens (
  id INT NOT NULL AUTO_INCREMENT,
  user_id INT NOT NULL,
  purpose VARCHAR(24) NOT NULL,
  token_hash VARCHAR(64) NOT NULL,
  expires_at DATETIME(6) NOT NULL,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (id),
  UNIQUE KEY auth_tokens_token_hash_uq (token_hash),
  KEY auth_tokens_user_purpose_idx (user_id, purpose),
  KEY auth_tokens_expiry_idx (expires_at),
  CONSTRAINT auth_tokens_user_id_users_id_fk
    FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB;
