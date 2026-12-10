-- Persistent, global lockout for the shared administrator action PIN.
-- The singleton state survives IP changes, process restarts, and multiple API instances.
CREATE TABLE IF NOT EXISTS admin_action_pin_lockout (
  id INT NOT NULL PRIMARY KEY,
  failed_attempts INT NOT NULL DEFAULT 0,
  window_started_at DATETIME(6) NULL,
  locked_until DATETIME(6) NULL,
  updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
);

INSERT INTO admin_action_pin_lockout (id, failed_attempts)
VALUES (1, 0)
ON DUPLICATE KEY UPDATE id = VALUES(id);
