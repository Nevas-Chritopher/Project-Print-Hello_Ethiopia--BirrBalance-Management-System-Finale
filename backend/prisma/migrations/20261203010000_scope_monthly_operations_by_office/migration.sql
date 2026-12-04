ALTER TABLE monthly_allocation_settings
  DROP CONSTRAINT IF EXISTS monthly_allocation_settings_singleton;

CREATE SEQUENCE IF NOT EXISTS monthly_allocation_settings_id_seq;
SELECT setval(
  'monthly_allocation_settings_id_seq',
  GREATEST(COALESCE((SELECT MAX(id) FROM monthly_allocation_settings), 0), 1)
);
ALTER TABLE monthly_allocation_settings
  ALTER COLUMN id DROP DEFAULT,
  ALTER COLUMN id SET DEFAULT nextval('monthly_allocation_settings_id_seq');
ALTER SEQUENCE monthly_allocation_settings_id_seq
  OWNED BY monthly_allocation_settings.id;

ALTER TABLE monthly_allocation_settings
  ADD COLUMN IF NOT EXISTS head_office_id INTEGER;
UPDATE monthly_allocation_settings
SET head_office_id = (SELECT MIN(id) FROM head_offices)
WHERE head_office_id IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS monthly_allocation_settings_head_office_id_key
  ON monthly_allocation_settings (head_office_id);
ALTER TABLE monthly_allocation_settings
  ADD CONSTRAINT monthly_allocation_settings_head_office_id_fkey
  FOREIGN KEY (head_office_id) REFERENCES head_offices(id) ON DELETE CASCADE;

ALTER TABLE monthly_allocation_approvals
  ADD COLUMN IF NOT EXISTS head_office_id INTEGER;
UPDATE monthly_allocation_approvals
SET head_office_id = (SELECT MIN(id) FROM head_offices)
WHERE head_office_id IS NULL;
ALTER TABLE monthly_allocation_approvals
  DROP CONSTRAINT IF EXISTS monthly_allocation_approvals_month_key;
CREATE UNIQUE INDEX IF NOT EXISTS monthly_allocation_approvals_head_office_id_month_key
  ON monthly_allocation_approvals (head_office_id, month);
ALTER TABLE monthly_allocation_approvals
  ADD CONSTRAINT monthly_allocation_approvals_head_office_id_fkey
  FOREIGN KEY (head_office_id) REFERENCES head_offices(id) ON DELETE CASCADE;

ALTER TABLE monthly_payment_schedules
  ADD COLUMN IF NOT EXISTS head_office_id INTEGER;
UPDATE monthly_payment_schedules AS schedule
SET head_office_id = COALESCE(
  (SELECT department.head_office_id FROM departments AS department WHERE department.id = schedule.department_id),
  (SELECT creator.head_office_id FROM users AS creator WHERE creator.id = schedule.created_by)
)
WHERE schedule.head_office_id IS NULL;
ALTER TABLE monthly_payment_schedules
  ADD CONSTRAINT monthly_payment_schedules_head_office_id_fkey
  FOREIGN KEY (head_office_id) REFERENCES head_offices(id) ON DELETE CASCADE;
CREATE INDEX IF NOT EXISTS idx_monthly_payment_schedules_office_active_payout
  ON monthly_payment_schedules (head_office_id, is_active, payout_day);
