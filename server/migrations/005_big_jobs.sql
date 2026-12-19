-- Fees before work (per kind of request), jobs over several days, and paying big jobs in parts.

-- Upfront fees and each part of a job paid in parts are charged on their own.
ALTER TABLE payments DROP CONSTRAINT IF EXISTS payments_kind_check;
ALTER TABLE payments ADD CONSTRAINT payments_kind_check CHECK (kind IN ('escrow', 'order', 'refund', 'payout', 'tip', 'protection', 'fee', 'part'));

-- A job paid in parts releases one ledger entry per part. Still at most one per job, type and part.
ALTER TABLE ledger ADD COLUMN IF NOT EXISTS part_no INT NOT NULL DEFAULT 0;
DROP INDEX IF EXISTS ledger_job_once;
CREATE UNIQUE INDEX IF NOT EXISTS ledger_job_once ON ledger (job_id, type, part_no) WHERE job_id IS NOT NULL;

-- Sleek's limits, changed only from the admin console (versioned like every other setting).
INSERT INTO config_settings (key, value) VALUES
  ('fee_caps', '{"booking": 10000, "inspection": 50000, "consultancy": 200000}'),
  ('part_pay', '{"twoFrom": 150000, "threeFrom": 500000}')
ON CONFLICT (key) DO NOTHING;
