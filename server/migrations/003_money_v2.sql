-- Master Build Prompt v2, Section 1a: Sleek earns a commission on every transaction line.
-- Every line records gross, Sleek's commission and the professional's share, in integer kobo
-- with a currency code. The guarantee reserve is a slice of Sleek's commission only.

-- The artisan ledger keeps naira but must hold kobo precision now that 20% can produce kobo.
ALTER TABLE ledger ALTER COLUMN amount TYPE NUMERIC(18, 2);

CREATE TABLE IF NOT EXISTS ledger_lines (
  id               TEXT PRIMARY KEY,
  source_type      TEXT NOT NULL CHECK (source_type IN ('job', 'order')),
  source_id        TEXT NOT NULL,
  line_type        TEXT NOT NULL CHECK (line_type IN ('booking_fee', 'inspection_fee', 'consultation_fee', 'job', 'milestone', 'emergency_surcharge', 'cancellation_fee', 'top_up', 'delivery_fee', 'product', 'rental', 'tip')),
  -- Artisan, seller or rider. Sellers and riders are not server users yet, so no foreign key.
  payee_id         TEXT NOT NULL,
  currency         TEXT NOT NULL DEFAULT 'NGN',
  gross            BIGINT NOT NULL CHECK (gross >= 0),
  sleek_commission BIGINT NOT NULL CHECK (sleek_commission >= 0),
  artisan_share    BIGINT NOT NULL CHECK (artisan_share >= 0),
  reserve          BIGINT NOT NULL DEFAULT 0 CHECK (reserve >= 0),
  rate_bps         INT NOT NULL CHECK (rate_bps BETWEEN 0 AND 10000),
  crew_split       JSONB,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (sleek_commission + artisan_share = gross),
  CHECK (reserve <= sleek_commission)
);
-- One line per source, type and payee: retries and webhook replays can't double-count.
CREATE UNIQUE INDEX IF NOT EXISTS ledger_lines_once ON ledger_lines (source_type, source_id, line_type, payee_id);
CREATE INDEX IF NOT EXISTS ledger_lines_type_time ON ledger_lines (line_type, created_at);

-- Every business rule is a versioned setting, changed only from the admin console.
CREATE TABLE IF NOT EXISTS config_settings (
  key        TEXT PRIMARY KEY,
  value      JSONB NOT NULL,
  version    INT NOT NULL DEFAULT 1,
  updated_by TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS config_history (
  id         BIGSERIAL PRIMARY KEY,
  key        TEXT NOT NULL,
  value      JSONB NOT NULL,
  version    INT NOT NULL,
  updated_by TEXT,
  reason     TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
INSERT INTO config_settings (key, value) VALUES
  ('commission_bps', '2000'),
  ('guarantee_reserve_bps', '2000'),
  ('tip_commission_bps', '0'),
  ('fraud_review_naira', '20000000')
ON CONFLICT (key) DO NOTHING;

-- Feature flags (founder decision D17: on at launch; chat voice notes wait for speech-to-text).
CREATE TABLE IF NOT EXISTS feature_flags (
  key        TEXT PRIMARY KEY,
  enabled    BOOLEAN NOT NULL,
  updated_by TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
INSERT INTO feature_flags (key, enabled) VALUES
  ('sleek_services', TRUE),
  ('rider_delivery', TRUE),
  ('agencies', TRUE),
  ('ugent', TRUE),
  ('chat_voice_notes', FALSE)
ON CONFLICT (key) DO NOTHING;
