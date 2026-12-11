import express from 'express';
import multer from 'multer';
import { maxImageSize, normalizeImage } from '../images.js';
import { defaultFormFields, serializeFormField } from '../formFields/schema.js';
import { acceptsSameOrigin } from '../request.js';
import { loadTicketSummary } from '../tickets/routes.js';
import { buildDefaultLandingPage, validateLandingPage } from './schema.js';

const uploadBanner = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: maxImageSize, files: 1, fields: 5, parts: 8, fieldNameSize: 32, fieldSize: 256 * 1024 },
}).single('customBanner');

const eventSummaryColumns = `id, title, slug, description, category, event_date::text, start_time::text,
  end_time::text, time_zone, mode, venue, meeting_url, promo_video_url, organizer_name, contact_email, contact_phone,
  status, registration_start, registration_end, max_registrations, updated_at,
  banner_image IS NOT NULL AS has_banner, logo_image IS NOT NULL AS has_logo`;

function serializeEventSummary(row, galleryIds = []) {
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
    promoVideoUrl: row.promo_video_url ?? '',
    organizerName: row.organizer_name,
    contactEmail: row.contact_email,
    contactPhone: row.contact_phone,
    status: row.status,
    bannerUrl: row.has_banner ? `/api/events/${row.id}/media/banner?v=${row.updated_at.getTime()}` : null,
    logoUrl: row.has_logo ? `/api/events/${row.id}/media/logo?v=${row.updated_at.getTime()}` : null,
    galleryUrls: galleryIds.map((imageId) => `/api/events/${row.id}/gallery/${imageId}`),
  };
}

function serializeLandingPage(row, eventId) {
  return {
    id: row.id,
    templateId: row.template_id,
    themeConfig: row.theme_config,
    headline: row.headline,
    subheadline: row.subheadline,
    description: row.description,
    highlights: row.highlights,
    sections: row.sections,
    customBannerUrl: row.has_custom_banner
      ? `/api/events/${eventId}/landing-page/banner?v=${row.updated_at.getTime()}`
      : null,
    updatedAt: row.updated_at.toISOString(),
  };
}

export function createLandingPageRouter(database) {
  const router = express.Router({ mergeParams: true });

  router.get('/', async (request, response) => {
    const { rows: [eventRow] } = await database.query(
      `SELECT ${eventSummaryColumns} FROM events WHERE id = $1 AND organization_id = $2`,
      [request.params.id, response.locals.organization.id],
    );
    if (!eventRow) return response.status(404).json({ message: 'Event not found.' });

    const { rows: galleryRows } = await database.query(
      'SELECT id FROM event_gallery_images WHERE event_id = $1 ORDER BY sort_order ASC, created_at ASC',
      [eventRow.id],
    );
    const event = serializeEventSummary(eventRow, galleryRows.map((row) => row.id));
    const { rows: [pageRow] } = await database.query(
      `SELECT id, template_id, theme_config, headline, subheadline, description,
              highlights, sections, updated_at, custom_banner_image IS NOT NULL AS has_custom_banner
       FROM landing_pages WHERE event_id = $1`,
      [event.id],
    );

    const { rows: fieldRows } = await database.query(
      `SELECT id, label, field_key, type, required, options, validation_rules, sort_order
       FROM form_fields WHERE event_id = $1 ORDER BY sort_order ASC, id`,
      [event.id],
    );

    const ticketSummary = await loadTicketSummary(database, eventRow);

    return response.json({
      event,
      landingPage: pageRow ? serializeLandingPage(pageRow, event.id) : buildDefaultLandingPage(event),
      formFields: fieldRows.length ? fieldRows.map(serializeFormField) : defaultFormFields(),
      ticketSummary,
    });
  });

  router.put('/', acceptsSameOrigin, uploadBanner, async (request, response) => {
    const { rows: [eventRow] } = await database.query(
      'SELECT id FROM events WHERE id = $1 AND organization_id = $2',
      [request.params.id, response.locals.organization.id],
    );
    if (!eventRow) return response.status(404).json({ message: 'Event not found.' });

    let parsedPayload;
    try {
      parsedPayload = JSON.parse(request.body?.payload ?? '{}');
    } catch {
      return response.status(400).json({ message: 'Invalid landing page data.' });
    }

    const { errors, value } = validateLandingPage(parsedPayload);
    if (Object.keys(errors).length) {
      return response.status(400).json({ message: 'Check the highlighted fields.', fields: errors });
    }

    let customBanner;
    try {
      customBanner = await normalizeImage(request.file, { width: 1600, height: 900 });
    } catch {
      return response.status(400).json({
        message: 'Choose a valid JPG, PNG, or WebP banner image up to 2 MB.',
        fields: { customBanner: 'Choose a valid JPG, PNG, or WebP image up to 2 MB.' },
      });
    }

    const removeCustomBanner = request.body?.removeCustomBanner === 'true';

    const { rows: [saved] } = await database.query(
      `INSERT INTO landing_pages (
         event_id, template_id, theme_config, headline, subheadline, description,
         highlights, sections, custom_banner_image
       ) VALUES ($1, $2, $3::jsonb, $4, $5, $6, $7::jsonb, $8::jsonb, $9)
       ON CONFLICT (event_id) DO UPDATE SET
         template_id = EXCLUDED.template_id,
         theme_config = EXCLUDED.theme_config,
         headline = EXCLUDED.headline,
         subheadline = EXCLUDED.subheadline,
         description = EXCLUDED.description,
         highlights = EXCLUDED.highlights,
         sections = EXCLUDED.sections,
         custom_banner_image = CASE
           WHEN $10 THEN NULL
           ELSE COALESCE(EXCLUDED.custom_banner_image, landing_pages.custom_banner_image)
         END,
         updated_at = now()
       RETURNING id, template_id, theme_config, headline, subheadline, description,
                 highlights, sections, updated_at, custom_banner_image IS NOT NULL AS has_custom_banner`,
      [
        eventRow.id,
        value.templateId,
        JSON.stringify(value.themeConfig),
        value.headline,
        value.subheadline,
        value.description,
        JSON.stringify(value.highlights),
        JSON.stringify(value.sections),
        customBanner,
        removeCustomBanner,
      ],
    );

    return response.json({ landingPage: serializeLandingPage(saved, eventRow.id) });
  });

  router.get('/banner', async (request, response) => {
    const { rows: [row] } = await database.query(
      `SELECT lp.custom_banner_image AS image
       FROM landing_pages lp
       JOIN events e ON e.id = lp.event_id
       WHERE e.id = $1 AND e.organization_id = $2`,
      [request.params.id, response.locals.organization.id],
    );
    if (!row?.image) return response.status(404).json({ message: 'No custom banner uploaded.' });
    return response.set('X-Content-Type-Options', 'nosniff').type('image/webp').send(row.image);
  });

  return router;
}
