import express from 'express';
import { requireOrganization } from '../auth/sessions.js';

function serializeDashboardEvent(row) {
  return {
    id: row.id,
    title: row.title,
    slug: row.slug,
    category: row.category,
    eventDate: row.event_date,
    startTime: row.start_time.slice(0, 5),
    endTime: row.end_time.slice(0, 5),
    timeZone: row.time_zone,
    mode: row.mode,
    status: row.status,
  };
}

export function createDashboardRouter(database) {
  const router = express.Router();

  router.use((_request, response, next) => {
    response.set('Cache-Control', 'no-store');
    next();
  });

  router.use(requireOrganization(database));

  router.get('/', async (_request, response) => {
    const organizationId = response.locals.organization.id;
    const { rows } = await database.query(
      `SELECT id, title, slug, category, event_date::text, start_time::text, end_time::text,
              time_zone, mode, status
       FROM events
       WHERE organization_id = $1
       ORDER BY event_date ASC, start_time ASC, id`,
      [organizationId],
    );

    const events = rows.map(serializeDashboardEvent);
    const activeEvents = events.filter((event) => event.status === 'published').length;

    const { rows: [countRow] } = await database.query(
      `SELECT COUNT(*)::int AS total
       FROM registrations r
       JOIN events e ON e.id = r.event_id
       WHERE e.organization_id = $1`,
      [organizationId],
    );

    const { rows: recentRows } = await database.query(
      `SELECT r.id, r.registration_code, r.participant_name, r.participant_email,
              r.ticket_category_name, r.created_at, e.title AS event_title
       FROM registrations r
       JOIN events e ON e.id = r.event_id
       WHERE e.organization_id = $1
       ORDER BY r.created_at DESC, r.id
       LIMIT 10`,
      [organizationId],
    );

    response.json({
      stats: {
        totalEvents: events.length,
        activeEvents,
        totalRegistrations: countRow?.total ?? 0,
      },
      events,
      recentRegistrations: recentRows.map((row) => ({
        id: row.id,
        registrationCode: row.registration_code,
        participantName: row.participant_name,
        participantEmail: row.participant_email,
        ticketCategory: row.ticket_category_name,
        eventTitle: row.event_title,
        createdAt: row.created_at.toISOString(),
      })),
    });
  });

  return router;
}
