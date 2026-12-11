-- Up Migration
CREATE TABLE landing_pages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL UNIQUE REFERENCES events(id) ON DELETE CASCADE,
  template_id text NOT NULL DEFAULT 'editorial',
  theme_config jsonb NOT NULL DEFAULT '{}'::jsonb,
  headline text NOT NULL,
  subheadline text NOT NULL DEFAULT '',
  description text NOT NULL,
  highlights jsonb NOT NULL DEFAULT '[]'::jsonb,
  sections jsonb NOT NULL DEFAULT '[]'::jsonb,
  custom_banner_image bytea,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Down Migration
DROP TABLE landing_pages;
