-- Up Migration
CREATE TABLE events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  title text NOT NULL,
  slug text NOT NULL UNIQUE,
  description text NOT NULL,
  category text NOT NULL,
  event_date date NOT NULL,
  start_time time NOT NULL,
  end_time time NOT NULL,
  time_zone text NOT NULL,
  mode text NOT NULL CHECK (mode IN ('online', 'offline')),
  venue text,
  meeting_url text,
  organizer_name text NOT NULL,
  contact_email text NOT NULL,
  contact_phone text NOT NULL,
  banner_image bytea,
  logo_image bytea,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'cancelled')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (end_time > start_time),
  CHECK ((mode = 'offline' AND venue IS NOT NULL AND meeting_url IS NULL)
      OR (mode = 'online' AND venue IS NULL AND meeting_url IS NOT NULL))
);

CREATE INDEX events_organization_updated_idx ON events (organization_id, updated_at DESC, id);

-- Down Migration
DROP TABLE events;
