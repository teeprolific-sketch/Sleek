-- Live location while a pro is on the way to a paid job. Only the latest point is
-- kept, and it is deleted when work starts or the job ends (privacy by design).
CREATE TABLE IF NOT EXISTS job_live_location (
  job_id      TEXT PRIMARY KEY REFERENCES jobs(id) ON DELETE CASCADE,
  lat         DOUBLE PRECISION NOT NULL CHECK (lat BETWEEN 4.0 AND 14.0),
  lng         DOUBLE PRECISION NOT NULL CHECK (lng BETWEEN 2.6 AND 14.7),
  accuracy_m  REAL,
  heading     REAL,
  recorded_at TIMESTAMPTZ NOT NULL
);
