import express from 'express';
import { acceptsSameOrigin } from '../request.js';
import {
  computeTicketAvailability,
  defaultTicketCategories,
  serializeTicketCategory,
  validateTicketsPayload,
} from './schema.js';

const uuidPattern = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;

function serializeEventTicketSettings(row) {
  return {
    id: row.id,
    title: row.title,
    slug: row.slug,
    status: row.status,
    registrationStart: row.registration_start ? row.registration_start.toISOString() : null,
    registrationEnd: row.registration_end ? row.registration_end.toISOString() : null,
    maxRegistrations: row.max_registrations ?? null,
  };
}

export async function loadTicketSummary(database, eventRow) {
  const { rows: categoryRows } = await database.query(
    `SELECT id, name, quantity, sort_order
     FROM ticket_categories
     WHERE event_id = $1
     ORDER BY sort_order ASC, id`,
    [eventRow.id],
  );

  const { rows: countRows } = await database.query(
    `SELECT ticket_category_id, COUNT(*)::int AS booked
     FROM registrations
     WHERE event_id = $1
     GROUP BY ticket_category_id`,
    [eventRow.id],
  );

  const countsByCategoryId = {};
  for (const row of countRows) {
    if (row.ticket_category_id) countsByCategoryId[row.ticket_category_id] = row.booked;
  }

  const isDefault = categoryRows.length === 0;
  const categories = isDefault ? defaultTicketCategories() : categoryRows.map(serializeTicketCategory);
  const settings = serializeEventTicketSettings(eventRow);
  const availability = computeTicketAvailability(settings, categories, countsByCategoryId);

  return {
    isDefault,
    registrationStart: settings.registrationStart,
    registrationEnd: settings.registrationEnd,
    maxRegistrations: settings.maxRegistrations,
    categories: availability.categories,
    availability,
  };
}

export function createTicketsRouter(database) {
  const router = express.Router({ mergeParams: true });

  router.get('/', async (request, response) => {
    const { rows: [eventRow] } = await database.query(
      `SELECT id, title, slug, status, registration_start, registration_end, max_registrations
       FROM events
       WHERE id = $1 AND organization_id = $2`,
      [request.params.id, response.locals.organization.id],
    );
    if (!eventRow) return response.status(404).json({ message: 'Event not found.' });

    const summary = await loadTicketSummary(database, eventRow);
    return response.json({
      event: serializeEventTicketSettings(eventRow),
      ...summary,
    });
  });

  router.put('/', acceptsSameOrigin, express.json({ limit: '64kb' }), async (request, response) => {
    const { rows: [eventRow] } = await database.query(
      'SELECT id, title, slug, status FROM events WHERE id = $1 AND organization_id = $2',
      [request.params.id, response.locals.organization.id],
    );
    if (!eventRow) return response.status(404).json({ message: 'Event not found.' });

    const { error, value } = validateTicketsPayload(request.body);
    if (error) {
      return response.status(400).json({ message: error });
    }

    const client = await database.connect();
    try {
      await client.query('BEGIN');

      const { rows: [updatedEvent] } = await client.query(
        `UPDATE events
         SET registration_start = $3,
             registration_end = $4,
             max_registrations = $5,
             updated_at = now()
         WHERE id = $1 AND organization_id = $2
         RETURNING id, title, slug, status, registration_start, registration_end, max_registrations`,
        [
          eventRow.id,
          response.locals.organization.id,
          value.registrationStart,
          value.registrationEnd,
          value.maxRegistrations,
        ],
      );

      const keepIds = value.categories
        .map((category) => category.id)
        .filter((id) => id && uuidPattern.test(id));

      if (keepIds.length) {
        await client.query(
          'DELETE FROM ticket_categories WHERE event_id = $1 AND NOT (id = ANY($2::uuid[]))',
          [eventRow.id, keepIds],
        );
      } else {
        await client.query('DELETE FROM ticket_categories WHERE event_id = $1', [eventRow.id]);
      }

      for (const category of value.categories) {
        const keepId = category.id && uuidPattern.test(category.id) ? category.id : null;
        if (keepId) {
          const { rows: [updated] } = await client.query(
            `UPDATE ticket_categories
             SET name = $3, quantity = $4, sort_order = $5
             WHERE id = $1 AND event_id = $2
             RETURNING id`,
            [keepId, eventRow.id, category.name, category.quantity, category.order],
          );
          if (updated) continue;
        }
        await client.query(
          `INSERT INTO ticket_categories (event_id, name, quantity, sort_order)
           VALUES ($1, $2, $3, $4)`,
          [eventRow.id, category.name, category.quantity, category.order],
        );
      }

      await client.query('COMMIT');

      const summary = await loadTicketSummary(database, updatedEvent);
      return response.json({
        event: serializeEventTicketSettings(updatedEvent),
        ...summary,
      });
    } catch (failure) {
      await client.query('ROLLBACK');
      if (failure.code === '23503') {
        return response.status(409).json({
          message: 'Cannot remove a ticket category that already has participant registrations.',
        });
      }
      throw failure;
    } finally {
      client.release();
    }
  });

  return router;
}
