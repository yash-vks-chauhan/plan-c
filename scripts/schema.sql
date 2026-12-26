CREATE TABLE IF NOT EXISTS planc_runs(
  id uuid PRIMARY KEY,
  created_at timestamptz NOT NULL DEFAULT now(),
  summary jsonb NOT NULL
);
CREATE INDEX IF NOT EXISTS planc_age ON planc_runs(created_at);
CREATE TABLE IF NOT EXISTS planc_limits(
  bucket text PRIMARY KEY,
  used integer NOT NULL CHECK(used >= 0)
);
CREATE TABLE IF NOT EXISTS planc_cache(
  id text PRIMARY KEY,
  created_at timestamptz NOT NULL DEFAULT now(),
  review jsonb NOT NULL
);
ALTER TABLE planc_limits ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now();
CREATE INDEX IF NOT EXISTS planc_cache_age ON planc_cache(created_at);
CREATE INDEX IF NOT EXISTS planc_limit_age ON planc_limits(created_at);
