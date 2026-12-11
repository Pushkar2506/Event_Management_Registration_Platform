-- Up Migration
CREATE TABLE registrations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  registration_code text NOT NULL UNIQUE,
  event_id uuid NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  ticket_category_id uuid REFERENCES ticket_categories(id) ON DELETE RESTRICT,
  ticket_category_name text NOT NULL,
  participant_name text NOT NULL,
  participant_email text NOT NULL,
  participant_phone text NOT NULL DEFAULT '',
  responses jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX registrations_event_created_idx ON registrations (event_id, created_at DESC, id);
CREATE INDEX registrations_ticket_idx ON registrations (ticket_category_id);

-- Down Migration
DROP TABLE registrations;
