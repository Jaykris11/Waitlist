-- Optional: The API also auto-creates this table on first request.
CREATE TABLE IF NOT EXISTS waitlist_signups (
  id BIGSERIAL PRIMARY KEY,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  role TEXT NOT NULL CHECK (role IN ('commuter', 'driver')),
  area_or_route TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_waitlist_role ON waitlist_signups (role);
CREATE INDEX IF NOT EXISTS idx_waitlist_created_at ON waitlist_signups (created_at DESC);
