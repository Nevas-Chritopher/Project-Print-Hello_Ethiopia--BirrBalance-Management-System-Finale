ALTER TABLE expired_balance_restorations
  ALTER COLUMN manager_id DROP NOT NULL;

ALTER TABLE expired_balance_restorations
  DROP CONSTRAINT IF EXISTS expired_balance_restorations_manager_id_fkey;

ALTER TABLE expired_balance_restorations
  ADD CONSTRAINT expired_balance_restorations_manager_id_fkey
  FOREIGN KEY (manager_id) REFERENCES users(id)
  ON DELETE SET NULL ON UPDATE NO ACTION;
