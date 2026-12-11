-- Up Migration
ALTER TABLE events
  DROP CONSTRAINT IF EXISTS events_status_check;

ALTER TABLE events
  ADD CONSTRAINT events_status_check
  CHECK (status IN ('draft', 'published', 'closed', 'cancelled'));

ALTER TABLE events
  ADD COLUMN IF NOT EXISTS registration_start timestamptz,
  ADD COLUMN IF NOT EXISTS registration_end timestamptz,
  ADD COLUMN IF NOT EXISTS max_registrations integer CHECK (max_registrations IS NULL OR max_registrations > 0);

-- Down Migration
ALTER TABLE events
  DROP COLUMN IF EXISTS max_registrations,
  DROP COLUMN IF EXISTS registration_end,
  DROP COLUMN IF EXISTS registration_start;

ALTER TABLE events
  DROP CONSTRAINT IF EXISTS events_status_check;

ALTER TABLE events
  ADD CONSTRAINT events_status_check
  CHECK (status IN ('draft', 'published', 'cancelled'));
