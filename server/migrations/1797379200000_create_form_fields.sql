-- Up Migration
CREATE TABLE form_fields (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  label text NOT NULL,
  field_key text NOT NULL,
  type text NOT NULL CHECK (type IN (
    'short_text',
    'long_text',
    'email',
    'phone',
    'number',
    'dropdown',
    'radio',
    'checkbox',
    'date'
  )),
  required boolean NOT NULL DEFAULT false,
  options jsonb NOT NULL DEFAULT '[]'::jsonb,
  validation_rules jsonb NOT NULL DEFAULT '{}'::jsonb,
  sort_order integer NOT NULL DEFAULT 0,
  UNIQUE (event_id, field_key)
);

CREATE INDEX form_fields_event_order_idx ON form_fields (event_id, sort_order, id);

-- Down Migration
DROP TABLE form_fields;
