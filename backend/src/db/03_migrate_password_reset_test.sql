USE controlatudinero_test;

CREATE TABLE IF NOT EXISTS password_reset_tokens (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,

  user_id INT UNSIGNED NOT NULL,

  token_hash CHAR(64) NOT NULL UNIQUE,

  expires_at DATETIME NOT NULL,

  used_at DATETIME NULL,

  INDEX idx_password_reset_user (user_id),

  CONSTRAINT fk_password_reset_user
    FOREIGN KEY (user_id)
    REFERENCES users(id)
    ON DELETE CASCADE

) ENGINE=InnoDB;