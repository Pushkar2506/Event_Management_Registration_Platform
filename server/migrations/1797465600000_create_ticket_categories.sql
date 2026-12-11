-- Up Migration
CREATE TABLE ticket_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  name text NOT NULL,
  quantity integer NOT NULL CHECK (quantity > 0),
  sort_order integer NOT NULL DEFAULT 0
);

CREATE INDEX ticket_categories_event_order_idx ON ticket_categories (event_id, sort_order, id);

-- Down Migration
DROP TABLE ticket_categories;
