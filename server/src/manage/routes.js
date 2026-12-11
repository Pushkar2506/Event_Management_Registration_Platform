import express from 'express';
import { defaultFormFields, serializeFormField } from '../formFields/schema.js';
import { loadTicketSummary } from '../tickets/routes.js';

function escapeCsvCell(value) {
  const str = Array.isArray(value)
    ? value.join('; ')
    : (typeof value === 'boolean' ? (value ? 'Yes' : 'No') : String(value ?? ''));
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

function buildParticipantFilter(eventId, query = {}) {
  const conditions = ['event_id = $1'];
  const params = [eventId];

  const search = typeof query.search === 'string' ? query.search.trim() : '';
  if (search) {
    params.push(`%${search}%`);
    const idx = params.length;
    conditions.push(`(
      participant_name ILIKE $${idx}
      OR participant_email ILIKE $${idx}
      OR participant_phone ILIKE $${idx}
      OR registration_code ILIKE $${idx}
    )`);
  }

  const ticketCategory = typeof query.ticketCategory === 'string' ? query.ticketCategory.trim() : '';
  if (ticketCategory) {
    params.push(ticketCategory);
    conditions.push(`ticket_category_name = $${params.length}`);
  }

  const date = typeof query.date === 'string' ? query.date.trim() : '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    params.push(date);
    conditions.push(`created_at::date = $${params.length}::date`);
  }

  return { whereClause: conditions.join(' AND '), params };
}

function serializeParticipant(row) {
  return {
    id: row.id,
    registrationCode: row.registration_code,
    ticketCategoryId: row.ticket_category_id,
    ticketCategoryName: row.ticket_category_name,
    participantName: row.participant_name,
    participantEmail: row.participant_email,
    participantPhone: row.participant_phone,
    responses: row.responses ?? {},
    createdAt: row.created_at.toISOString(),
  };
}

export function createManageRouter(database) {
  const router = express.Router({ mergeParams: true });

  router.get('/', async (request, response) => {
    const { rows: [eventRow] } = await database.query(
      `SELECT id, title, slug, description, category, event_date::text, start_time::text,
              end_time::text, time_zone, mode, venue, meeting_url, organizer_name,
              contact_email, contact_phone, status, registration_start, registration_end,
              max_registrations, updated_at
       FROM events
       WHERE id = $1 AND organization_id = $2`,
      [request.params.id, response.locals.organization.id],
    );
    if (!eventRow) return response.status(404).json({ message: 'Event not found.' });

    const ticketSummary = await loadTicketSummary(database, eventRow);

    const { rows: fieldRows } = await database.query(
      `SELECT id, label, field_key, type, required, options, validation_rules, sort_order
       FROM form_fields
       WHERE event_id = $1
       ORDER BY sort_order ASC, id`,
      [eventRow.id],
    );
    const fields = fieldRows.length ? fieldRows.map(serializeFormField) : defaultFormFields();

    const { whereClause, params } = buildParticipantFilter(eventRow.id, request.query);
    const { rows: participantRows } = await database.query(
      `SELECT id, registration_code, ticket_category_id, ticket_category_name,
              participant_name, participant_email, participant_phone, responses, created_at
       FROM registrations
       WHERE ${whereClause}
       ORDER BY created_at DESC, id`,
      params,
    );

    const { rows: categoryNameRows } = await database.query(
      `SELECT DISTINCT ticket_category_name
       FROM registrations
       WHERE event_id = $1
       ORDER BY ticket_category_name`,
      [eventRow.id],
    );

    const { rows: dailyRows } = await database.query(
      `SELECT created_at::date::text AS date, COUNT(*)::int AS count
       FROM registrations
       WHERE event_id = $1
       GROUP BY created_at::date
       ORDER BY date ASC`,
      [eventRow.id],
    );

    const ticketNames = [...new Set([
      ...ticketSummary.categories.map((item) => item.name),
      ...categoryNameRows.map((row) => row.ticket_category_name),
    ])];

    return response.json({
      event: {
        id: eventRow.id,
        title: eventRow.title,
        slug: eventRow.slug,
        category: eventRow.category,
        eventDate: eventRow.event_date,
        startTime: eventRow.start_time.slice(0, 5),
        endTime: eventRow.end_time.slice(0, 5),
        timeZone: eventRow.time_zone,
        mode: eventRow.mode,
        venue: eventRow.venue ?? '',
        meetingUrl: eventRow.meeting_url ?? '',
        status: eventRow.status,
      },
      stats: {
        totalRegistrations: ticketSummary.availability.totalBooked,
        totalCapacity: ticketSummary.availability.totalCapacity,
        seatsRemaining: ticketSummary.availability.overallRemaining,
        categories: ticketSummary.categories,
        dailyRegistrations: dailyRows,
      },
      ticketNames,
      fields,
      participants: participantRows.map(serializeParticipant),
    });
  });

  router.get('/export.csv', async (request, response) => {
    const { rows: [eventRow] } = await database.query(
      'SELECT id, slug FROM events WHERE id = $1 AND organization_id = $2',
      [request.params.id, response.locals.organization.id],
    );
    if (!eventRow) return response.status(404).json({ message: 'Event not found.' });

    const { rows: fieldRows } = await database.query(
      `SELECT id, label, field_key, type, required, options, validation_rules, sort_order
       FROM form_fields
       WHERE event_id = $1
       ORDER BY sort_order ASC, id`,
      [eventRow.id],
    );
    const fields = fieldRows.length ? fieldRows.map(serializeFormField) : defaultFormFields();

    const { whereClause, params } = buildParticipantFilter(eventRow.id, request.query);
    const { rows: participantRows } = await database.query(
      `SELECT registration_code, ticket_category_name, participant_name,
              participant_email, participant_phone, responses, created_at
       FROM registrations
       WHERE ${whereClause}
       ORDER BY created_at DESC, id`,
      params,
    );

    const headers = [
      'Registration ID',
      'Ticket Category',
      'Participant Name',
      'Participant Email',
      'Participant Phone',
      'Registered At',
      ...fields.map((field) => field.label),
    ];

    const lines = [headers.map(escapeCsvCell).join(',')];
    for (const row of participantRows) {
      const responses = row.responses ?? {};
      const cells = [
        row.registration_code,
        row.ticket_category_name,
        row.participant_name,
        row.participant_email,
        row.participant_phone,
        row.created_at.toISOString(),
        ...fields.map((field) => responses[field.fieldKey] ?? ''),
      ];
      lines.push(cells.map(escapeCsvCell).join(','));
    }

    const filename = `${eventRow.slug || 'event'}-participants.csv`;
    response.set('Content-Type', 'text/csv; charset=utf-8');
    response.set('Content-Disposition', `attachment; filename="${filename}"`);
    return response.send(`\uFEFF${lines.join('\r\n')}`);
  });

  return router;
}
