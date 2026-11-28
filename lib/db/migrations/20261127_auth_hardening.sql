-- Hostinger MySQL only. Back up the database, then execute this file once.
-- This creates administrator MFA and audit tables without changing user rows.

CREATE TABLE admin_mfa (
  user_id INT NOT NULL PRIMARY KEY,
  secret_encrypted TEXT NULL,
  enabled_at DATETIME(6) NULL,
  recovery_codes TEXT NULL,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  CONSTRAINT admin_mfa_user_fk
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE admin_audit_logs (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  admin_user_id INT NOT NULL,
  method VARCHAR(10) NOT NULL,
  path VARCHAR(500) NOT NULL,
  status_code INT NOT NULL,
  request_id VARCHAR(100) NULL,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  KEY admin_audit_actor_created_idx (admin_user_id, created_at),
  KEY admin_audit_created_idx (created_at)
);
