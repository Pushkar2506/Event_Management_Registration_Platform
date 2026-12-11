-- Up Migration
ALTER TABLE form_fields
  DROP CONSTRAINT IF EXISTS form_fields_type_check;

ALTER TABLE form_fields
  ADD CONSTRAINT form_fields_type_check CHECK (type IN (
    'short_text',
    'long_text',
    'email',
    'phone',
    'number',
    'dropdown',
    'radio',
    'checkbox',
    'date',
    'file'
  ));

ALTER TABLE events
  ADD COLUMN IF NOT EXISTS promo_video_url text;

CREATE TABLE event_gallery_images (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  image_data bytea NOT NULL,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX event_gallery_images_event_idx ON event_gallery_images (event_id, sort_order, id);

-- Down Migration
DROP TABLE IF EXISTS event_gallery_images;

ALTER TABLE events
  DROP COLUMN IF EXISTS promo_video_url;

ALTER TABLE form_fields
  DROP CONSTRAINT IF EXISTS form_fields_type_check;

ALTER TABLE form_fields
  ADD CONSTRAINT form_fields_type_check CHECK (type IN (
    'short_text',
    'long_text',
    'email',
    'phone',
    'number',
    'dropdown',
    'radio',
    'checkbox',
    'date'
  ));
