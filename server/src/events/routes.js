import { randomUUID } from 'node:crypto';
import express from 'express';
import multer from 'multer';
import { requireOrganization } from '../auth/sessions.js';
import { maxImageSize, normalizeImage } from '../images.js';
import { acceptsSameOrigin } from '../request.js';
import { createFormFieldsRouter } from '../formFields/routes.js';
import { createLandingPageRouter } from '../landingPages/routes.js';
import { createManageRouter } from '../manage/routes.js';
import { createTicketsRouter } from '../tickets/routes.js';
import { normalizeSlug, validateEvent } from './validation.js';

const uuidPattern = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const allowedStatuses = new Set(['draft', 'published', 'closed', 'cancelled']);
const eventColumns = `id, title, slug, description, category, event_date::text, start_time::text,
  end_time::text, time_zone, mode, venue, meeting_url, promo_video_url, organizer_name, contact_email, contact_phone,
  status, updated_at, banner_image IS NOT NULL AS has_banner, logo_image IS NOT NULL AS has_logo`;
const dimensions = { banner: { width: 1600, height: 900 }, logo: { width: 512, height: 512 } };
const mediaColumns = new Map([['banner', 'banner_image'], ['logo', 'logo_image']]);
const uploads = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: maxImageSize, files: 6, fields: 24, parts: 30, fieldNameSize: 32, fieldSize: 16 * 1024 },
}).fields([
  { name: 'banner', maxCount: 1 },
  { name: 'logo', maxCount: 1 },
  { name: 'gallery', maxCount: 4 },
]);

function serializeEvent(row, galleryIds = []) {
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
    galleryImages: galleryIds.map((imageId) => ({
      id: imageId,
      url: `/api/events/${row.id}/gallery/${imageId}`,
    })),
  };
}

function baseSlug(title) {
  const normalized = normalizeSlug(title);
  return normalized.length >= 2 ? normalized : 'event';
}

async function readDraft(request, response, next) {
  const { values, errors } = validateEvent(request.body);
  if (Object.keys(errors).length) {
    return response.status(400).json({ message: 'Check the highlighted fields.', fields: errors });
  }

  const images = {};
  for (const [field, size] of Object.entries(dimensions)) {
    try {
      images[field] = await normalizeImage(request.files?.[field]?.[0], size);
    } catch {
      errors[field] = 'Choose a valid JPG, PNG, or WebP image up to 2 MB and 16 megapixels.';
    }
  }
  if (Object.keys(errors).length) {
    return response.status(400).json({ message: 'Check the highlighted fields.', fields: errors });
  }

  const galleryBuffers = [];
  for (const file of request.files?.gallery ?? []) {
    try {
      const normalized = await normalizeImage(file, { width: 1200, height: 900 });
      if (normalized) galleryBuffers.push(normalized);
    } catch {
      errors.gallery = 'Choose valid JPG, PNG, or WebP gallery images up to 2 MB each.';
    }
  }
  if (Object.keys(errors).length) {
    return response.status(400).json({ message: 'Check the highlighted fields.', fields: errors });
  }

  response.locals.draft = [
    values.title, values.description, values.category, values.eventDate, values.startTime,
    values.endTime, values.timeZone, values.mode, values.venue, values.meetingUrl, values.promoVideoUrl,
    values.organizerName, values.contactEmail, values.contactPhone, images.banner, images.logo,
  ];
  response.locals.galleryBuffers = galleryBuffers;
  response.locals.slug = values.slug;
  response.locals.removeBanner = request.body?.removeBanner === 'true';
  response.locals.removeLogo = request.body?.removeLogo === 'true';
  next();
}

function notFound(response) {
  return response.status(404).json({ message: 'Event not found.' });
}

export function createEventsRouter(database) {
  const router = express.Router();
  router.use((_request, response, next) => {
    response.set('Cache-Control', 'no-store');
    next();
  });
  router.use(requireOrganization(database));

  router.param('id', (request, response, next, id) => {
    if (!uuidPattern.test(id)) return notFound(response);
    next();
  });

  router.use('/:id/landing-page', createLandingPageRouter(database));
  router.use('/:id/form-fields', createFormFieldsRouter(database));
  router.use('/:id/tickets', createTicketsRouter(database));
  router.use('/:id/manage', createManageRouter(database));

  router.get('/', async (_request, response) => {
    const { rows } = await database.query(
      `SELECT ${eventColumns} FROM events WHERE organization_id = $1 ORDER BY updated_at DESC, id`,
      [response.locals.organization.id],
    );
    response.json({ events: rows.map(serializeEvent) });
  });

  router.get('/slug-available', async (request, response) => {
    const slug = normalizeSlug(request.query.slug ?? '');
    if (slug.length < 2) {
      return response.json({ slug, available: false });
    }
    const excludeId = typeof request.query.excludeId === 'string' && uuidPattern.test(request.query.excludeId)
      ? request.query.excludeId
      : null;

    const { rows } = await database.query(
      excludeId
        ? 'SELECT 1 FROM events WHERE slug = $1 AND id <> $2 LIMIT 1'
        : 'SELECT 1 FROM events WHERE slug = $1 LIMIT 1',
      excludeId ? [slug, excludeId] : [slug],
    );
    return response.json({ slug, available: rows.length === 0 });
  });

  router.post('/', acceptsSameOrigin, uploads, readDraft, async (_request, response) => {
    const { organization, draft, slug: requestedSlug, galleryBuffers } = response.locals;
    const insertSql = `INSERT INTO events (
       organization_id, title, description, category, event_date, start_time, end_time,
       time_zone, mode, venue, meeting_url, promo_video_url, organizer_name, contact_email, contact_phone,
       banner_image, logo_image, slug
     ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18)
     ON CONFLICT (slug) DO NOTHING RETURNING ${eventColumns}`;

    async function saveGallery(eventId) {
      const ids = [];
      for (let i = 0; i < galleryBuffers.length; i++) {
        const { rows: [img] } = await database.query(
          'INSERT INTO event_gallery_images (event_id, image_data, sort_order) VALUES ($1, $2, $3) RETURNING id',
          [eventId, galleryBuffers[i], i],
        );
        ids.push(img.id);
      }
      return ids;
    }

    if (requestedSlug) {
      const { rows: [event] } = await database.query(insertSql, [organization.id, ...draft, requestedSlug]);
      if (event) {
        const galleryIds = await saveGallery(event.id);
        return response.status(201).location(`/api/events/${event.id}`).json({ event: serializeEvent(event, galleryIds) });
      }
      return response.status(409).json({
        message: 'Check the highlighted fields.',
        fields: { slug: 'This event URL is already taken. Choose another.' },
      });
    }

    const base = baseSlug(draft[0]);
    for (let attempt = 0; attempt < 3; attempt++) {
      const slug = attempt === 0 ? base : `${base}-${randomUUID().slice(0, 8)}`;
      const { rows: [event] } = await database.query(insertSql, [organization.id, ...draft, slug]);
      if (event) {
        const galleryIds = await saveGallery(event.id);
        return response.status(201).location(`/api/events/${event.id}`).json({ event: serializeEvent(event, galleryIds) });
      }
    }
    return response.status(409).json({ message: 'Could not reserve a unique event link. Please try again.' });
  });

  router.get('/:id', async (request, response) => {
    const { rows: [event] } = await database.query(
      `SELECT ${eventColumns} FROM events WHERE id = $1 AND organization_id = $2`,
      [request.params.id, response.locals.organization.id],
    );
    if (!event) return notFound(response);
    const { rows: galleryRows } = await database.query(
      'SELECT id FROM event_gallery_images WHERE event_id = $1 ORDER BY sort_order ASC, created_at ASC',
      [event.id],
    );
    return response.json({ event: serializeEvent(event, galleryRows.map((row) => row.id)) });
  });

  router.put('/:id', acceptsSameOrigin, async (request, response, next) => {
    const { rows: [event] } = await database.query(
      'SELECT status FROM events WHERE id = $1 AND organization_id = $2',
      [request.params.id, response.locals.organization.id],
    );
    if (!event) return notFound(response);
    if (event.status === 'cancelled') return response.status(409).json({ message: 'Cancelled events cannot be edited.' });
    response.locals.existingStatus = event.status;
    next();
  }, uploads, readDraft, async (request, response) => {
    const { organization, draft, slug, removeBanner, removeLogo, existingStatus, galleryBuffers } = response.locals;
    const nextSlug = existingStatus === 'draft' ? slug : '';
    try {
      const { rows: [event] } = await database.query(
        `UPDATE events SET
           title = $3, description = $4, category = $5, event_date = $6, start_time = $7,
           end_time = $8, time_zone = $9, mode = $10, venue = $11, meeting_url = $12,
           promo_video_url = $13, organizer_name = $14, contact_email = $15, contact_phone = $16,
           banner_image = CASE WHEN $19 THEN NULL ELSE COALESCE($17, banner_image) END,
           logo_image = CASE WHEN $20 THEN NULL ELSE COALESCE($18, logo_image) END,
           slug = COALESCE(NULLIF($21, ''), slug),
           updated_at = now()
         WHERE id = $1 AND organization_id = $2 AND status <> 'cancelled' RETURNING ${eventColumns}`,
        [request.params.id, organization.id, ...draft, removeBanner, removeLogo, nextSlug],
      );
      if (!event) return response.status(409).json({ message: 'This event changed. Reopen it and try again.' });

      for (let i = 0; i < galleryBuffers.length; i++) {
        await database.query(
          'INSERT INTO event_gallery_images (event_id, image_data, sort_order) VALUES ($1, $2, $3)',
          [event.id, galleryBuffers[i], i],
        );
      }

      const { rows: galleryRows } = await database.query(
        'SELECT id FROM event_gallery_images WHERE event_id = $1 ORDER BY sort_order ASC, created_at ASC',
        [event.id],
      );
      return response.json({ event: serializeEvent(event, galleryRows.map((row) => row.id)) });
    } catch (error) {
      if (error.code === '23505') {
        return response.status(409).json({
          message: 'Check the highlighted fields.',
          fields: { slug: 'This event URL is already taken. Choose another.' },
        });
      }
      throw error;
    }
  });

  router.get('/:id/gallery/:imageId', async (request, response) => {
    if (!uuidPattern.test(request.params.imageId)) return notFound(response);
    const { rows: [row] } = await database.query(
      `SELECT g.image_data AS image
       FROM event_gallery_images g
       JOIN events e ON e.id = g.event_id
       WHERE g.id = $1 AND e.id = $2 AND e.organization_id = $3`,
      [request.params.imageId, request.params.id, response.locals.organization.id],
    );
    if (!row?.image) return notFound(response);
    return response.set('X-Content-Type-Options', 'nosniff').type('image/webp').send(row.image);
  });

  router.delete('/:id/gallery/:imageId', acceptsSameOrigin, async (request, response) => {
    if (!uuidPattern.test(request.params.imageId)) return notFound(response);
    const { rowCount } = await database.query(
      `DELETE FROM event_gallery_images g
       USING events e
       WHERE g.id = $1 AND g.event_id = e.id AND e.id = $2 AND e.organization_id = $3`,
      [request.params.imageId, request.params.id, response.locals.organization.id],
    );
    if (!rowCount) return notFound(response);
    return response.status(204).end();
  });

  router.delete('/:id', acceptsSameOrigin, async (request, response) => {
    const { rowCount } = await database.query(
      'DELETE FROM events WHERE id = $1 AND organization_id = $2',
      [request.params.id, response.locals.organization.id],
    );
    if (!rowCount) return notFound(response);
    return response.status(204).end();
  });

  router.patch('/:id/status', acceptsSameOrigin, express.json({ limit: '4kb' }), async (request, response) => {
    const nextStatus = typeof request.body?.status === 'string' ? request.body.status.trim().toLowerCase() : '';
    if (!allowedStatuses.has(nextStatus)) {
      return response.status(400).json({ message: 'Choose a valid event status.' });
    }

    const { rows: [event] } = await database.query(
      `UPDATE events
       SET status = $3, updated_at = now()
       WHERE id = $1 AND organization_id = $2
       RETURNING ${eventColumns}`,
      [request.params.id, response.locals.organization.id, nextStatus],
    );
    if (!event) return notFound(response);
    return response.json({ event: serializeEvent(event) });
  });

  router.get('/:id/media/:kind', async (request, response) => {
    const column = mediaColumns.get(request.params.kind);
    if (!column) return notFound(response);

    const { rows: [event] } = await database.query(
      `SELECT ${column} AS image FROM events WHERE id = $1 AND organization_id = $2`,
      [request.params.id, response.locals.organization.id],
    );
    if (!event?.image) return notFound(response);
    return response.set('X-Content-Type-Options', 'nosniff').type('image/webp').send(event.image);
  });

  router.use((error, _request, response, next) => {
    if (response.headersSent) return next(error);
    if (error instanceof multer.MulterError && mediaColumns.has(error.field)) {
      return response.status(400).json({
        message: 'Check the highlighted fields.',
        fields: { [error.field]: 'Choose one image up to 2 MB.' },
      });
    }
    if (error instanceof multer.MulterError || error.status === 400) {
      return response.status(400).json({ message: 'The event form is invalid or exceeds the size limit.' });
    }
    console.error('Event request failed.', error.code ?? error.message ?? error.name);
    return response.status(500).json({ message: 'Could not save or load the event. Please try again.' });
  });

  return router;
}
