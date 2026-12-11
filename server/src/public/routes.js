import express from 'express';
import { defaultFormFields, serializeFormField } from '../formFields/schema.js';
import { buildDefaultLandingPage } from '../landingPages/schema.js';
import { loadTicketSummary } from '../tickets/routes.js';

function serializePublicEvent(row) {
  const version = row.updated_at.getTime();
  return {
    id: row.id,
    title: row.title,
    slug: row.slug,
    description: row.description,
    category: row.category,
    eventDate: row.event_date,
    startTime: row.start_time.slice(0, 5),
    endTime: row.end_time.slice(0, 5),
    timeZone: row.time_zone,
    mode: row.mode,
    venue: row.venue ?? '',
    meetingUrl: row.meeting_url ?? '',
    organizerName: row.organizer_name,
    contactEmail: row.contact_email,
    contactPhone: row.contact_phone,
    status: row.status,
    bannerUrl: row.has_banner ? `/api/public/events/${row.slug}/media/banner?v=${version}` : null,
    logoUrl: row.has_logo ? `/api/public/events/${row.slug}/media/logo?v=${version}` : null,
  };
}

export function createPublicRouter(database) {
  const router = express.Router();

  router.use((_request, response, next) => {
    response.set('Cache-Control', 'no-store');
    next();
  });

  router.get('/events/:slug', async (request, response) => {
    if (!database) {
      return response.status(503).json({ message: 'Event services are temporarily unavailable.' });
    }

    const slug = String(request.params.slug ?? '').trim().toLowerCase();
    const { rows: [eventRow] } = await database.query(
      `SELECT id, title, slug, description, category, event_date::text, start_time::text,
              end_time::text, time_zone, mode, venue, meeting_url, organizer_name,
              contact_email, contact_phone, status, registration_start, registration_end,
              max_registrations, updated_at,
              banner_image IS NOT NULL AS has_banner, logo_image IS NOT NULL AS has_logo
       FROM events
       WHERE slug = $1 AND status <> 'draft'`,
      [slug],
    );

    if (!eventRow) {
      return response.status(404).json({ message: 'Event not found or not published yet.' });
    }

    const event = serializePublicEvent(eventRow);

    const { rows: [pageRow] } = await database.query(
      `SELECT id, template_id, theme_config, headline, subheadline, description,
              highlights, sections, updated_at, custom_banner_image IS NOT NULL AS has_custom_banner
       FROM landing_pages
       WHERE event_id = $1`,
      [event.id],
    );

    const landingPage = pageRow
      ? {
        id: pageRow.id,
        templateId: pageRow.template_id,
        themeConfig: pageRow.theme_config,
        headline: pageRow.headline,
        subheadline: pageRow.subheadline,
        description: pageRow.description,
        highlights: pageRow.highlights,
        sections: pageRow.sections,
        customBannerUrl: pageRow.has_custom_banner
          ? `/api/public/events/${event.slug}/media/custom-banner?v=${pageRow.updated_at.getTime()}`
          : null,
      }
      : buildDefaultLandingPage(event);

    const { rows: fieldRows } = await database.query(
      `SELECT id, label, field_key, type, required, options, validation_rules, sort_order
       FROM form_fields
       WHERE event_id = $1
       ORDER BY sort_order ASC, id`,
      [event.id],
    );

    const formFields = fieldRows.length ? fieldRows.map(serializeFormField) : defaultFormFields();
    const ticketSummary = await loadTicketSummary(database, eventRow);

    return response.json({
      event,
      landingPage,
      formFields,
      ticketSummary,
    });
  });

  router.get('/events/:slug/media/:kind', async (request, response) => {
    if (!database) {
      return response.status(503).json({ message: 'Event services are temporarily unavailable.' });
    }

    const slug = String(request.params.slug ?? '').trim().toLowerCase();
    const { kind } = request.params;

    let query;
    if (kind === 'banner') {
      query = `SELECT banner_image AS image FROM events WHERE slug = $1 AND status <> 'draft'`;
    } else if (kind === 'logo') {
      query = `SELECT logo_image AS image FROM events WHERE slug = $1 AND status <> 'draft'`;
    } else if (kind === 'custom-banner') {
      query = `SELECT lp.custom_banner_image AS image
               FROM landing_pages lp
               JOIN events e ON e.id = lp.event_id
               WHERE e.slug = $1 AND e.status <> 'draft'`;
    } else {
      return response.status(404).json({ message: 'Media not found.' });
    }

    const { rows: [row] } = await database.query(query, [slug]);
    if (!row?.image) return response.status(404).json({ message: 'Media not found.' });

    return response.set('X-Content-Type-Options', 'nosniff').type('image/webp').send(row.image);
  });

  return router;
}
