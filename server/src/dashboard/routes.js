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

    response.json({
      stats: {
        totalEvents: events.length,
        activeEvents,
        totalRegistrations: 0,
      },
      events,
      recentRegistrations: [],
    });
  });

  return router;
}
