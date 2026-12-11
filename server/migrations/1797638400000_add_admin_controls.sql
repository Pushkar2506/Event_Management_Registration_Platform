-- Up Migration
ALTER TABLE organizations
  ADD COLUMN IF NOT EXISTS is_active boolean NOT NULL DEFAULT true;

ALTER TABLE events
  ADD COLUMN IF NOT EXISTS is_taken_down boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS taken_down_reason text;

-- Down Migration
ALTER TABLE events
  DROP COLUMN IF EXISTS taken_down_reason,
  DROP COLUMN IF EXISTS is_taken_down;

ALTER TABLE organizations
  DROP COLUMN IF EXISTS is_active;
