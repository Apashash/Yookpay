-- Hostinger MySQL only. Back up the database, then execute once before
-- deploying code that requires server-side session revocation.
-- Only a SHA-256 hash of the random session identifier is stored.
CREATE TABLE IF NOT EXISTS auth_sessions (
  id INT NOT NULL AUTO_INCREMENT,
  user_id INT NOT NULL,
  session_hash VARCHAR(64) NOT NULL,
  expires_at DATETIME(6) NOT NULL,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (id),
  UNIQUE KEY auth_sessions_session_hash_uq (session_hash),
  KEY auth_sessions_user_id_idx (user_id),
  KEY auth_sessions_expiry_idx (expires_at),
  CONSTRAINT auth_sessions_user_id_users_id_fk
    FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB;
