import { randomBytes } from 'node:crypto';
import express from 'express';
import { sendRegistrationConfirmationEmail } from '../email.js';
import { defaultFormFields, serializeFormField, validateFormResponses } from '../formFields/schema.js';
import { buildDefaultLandingPage } from '../landingPages/schema.js';
import { loadTicketSummary } from '../tickets/routes.js';
import { computeTicketAvailability, serializeTicketCategory } from '../tickets/schema.js';

function generateRegistrationCode() {
  const year = new Date().getUTCFullYear();
  const suffix = randomBytes(3).toString('hex').toUpperCase().slice(0, 5);
  return `REG-${year}-${suffix}`;
}

function extractParticipantSummary(fields, sanitized) {
  const nameField = fields.find((field) => field.fieldKey === 'full_name' || field.fieldKey === 'name')
    || fields.find((field) => field.type === 'short_text');
  const emailField = fields.find((field) => field.fieldKey === 'email')
    || fields.find((field) => field.type === 'email');
  const phoneField = fields.find((field) => field.fieldKey === 'phone')
    || fields.find((field) => field.type === 'phone');

  return {
    participantName: String((nameField && sanitized[nameField.fieldKey]) || 'Participant').slice(0, 120),
    participantEmail: String((emailField && sanitized[emailField.fieldKey]) || '').slice(0, 254),
    participantPhone: String((phoneField && sanitized[phoneField.fieldKey]) || '').slice(0, 32),
  };
}

function serializePublicEvent(row, galleryIds = []) {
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
    promoVideoUrl: row.promo_video_url ?? '',
    organizerName: row.organizer_name,
    contactEmail: row.contact_email,
    contactPhone: row.contact_phone,
    status: row.status,
    bannerUrl: row.has_banner ? `/api/public/events/${row.slug}/media/banner?v=${version}` : null,
    logoUrl: row.has_logo ? `/api/public/events/${row.slug}/media/logo?v=${version}` : null,
    galleryUrls: galleryIds.map((imageId) => `/api/public/events/${row.slug}/gallery/${imageId}`),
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
              end_time::text, time_zone, mode, venue, meeting_url, promo_video_url, organizer_name,
              contact_email, contact_phone, status, registration_start, registration_end,
              max_registrations, is_taken_down, updated_at,
              banner_image IS NOT NULL AS has_banner, logo_image IS NOT NULL AS has_logo
       FROM events
       WHERE slug = $1 AND status <> 'draft'`,
      [slug],
    );

    if (!eventRow || eventRow.is_taken_down) {
      return response.status(404).json({ message: 'Event not found or not published yet.' });
    }

    const { rows: galleryRows } = await database.query(
      'SELECT id FROM event_gallery_images WHERE event_id = $1 ORDER BY sort_order ASC, created_at ASC',
      [eventRow.id],
    );
    const event = serializePublicEvent(eventRow, galleryRows.map((row) => row.id));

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

  router.get('/events/:slug/gallery/:imageId', async (request, response) => {
    if (!database) return response.status(503).json({ message: 'Event services are temporarily unavailable.' });
    const slug = String(request.params.slug ?? '').trim().toLowerCase();
    const { imageId } = request.params;
    if (!/^[a-f0-9-]{36}$/i.test(imageId)) return response.status(404).json({ message: 'Media not found.' });

    const { rows: [row] } = await database.query(
      `SELECT g.image_data AS image
       FROM event_gallery_images g
       JOIN events e ON e.id = g.event_id
       WHERE g.id = $1 AND e.slug = $2 AND e.status <> 'draft' AND e.is_taken_down = false`,
      [imageId, slug],
    );
    if (!row?.image) return response.status(404).json({ message: 'Media not found.' });
    return response.set('X-Content-Type-Options', 'nosniff').type('image/webp').send(row.image);
  });

  router.post('/events/:slug/register', express.json({ limit: '1mb' }), async (request, response) => {
    if (!database) {
      return response.status(503).json({ message: 'Registration services are temporarily unavailable.' });
    }

    const slug = String(request.params.slug ?? '').trim().toLowerCase();
    const requestedTicketId = typeof request.body?.ticketCategoryId === 'string'
      ? request.body.ticketCategoryId.trim()
      : '';
    const rawResponses = request.body?.responses ?? {};

    const client = await database.connect();
    let savedRegistration;
    let publicEvent;

    try {
      await client.query('BEGIN');

      const { rows: [eventRow] } = await client.query(
        `SELECT id, title, slug, description, category, event_date::text, start_time::text,
                end_time::text, time_zone, mode, venue, meeting_url, organizer_name,
                contact_email, contact_phone, status, registration_start, registration_end,
                max_registrations, updated_at,
                banner_image IS NOT NULL AS has_banner, logo_image IS NOT NULL AS has_logo
         FROM events
         WHERE slug = $1
         FOR UPDATE`,
        [slug],
      );

      if (!eventRow || eventRow.status === 'draft') {
        await client.query('ROLLBACK');
        return response.status(404).json({ message: 'Event not found or not published yet.' });
      }

      if (eventRow.status !== 'published') {
        await client.query('ROLLBACK');
        return response.status(409).json({
          message: eventRow.status === 'cancelled'
            ? 'This event has been cancelled.'
            : 'Registrations are closed for this event.',
        });
      }

      let { rows: categoryRows } = await client.query(
        `SELECT id, name, quantity, sort_order
         FROM ticket_categories
         WHERE event_id = $1
         ORDER BY sort_order ASC, id
         FOR UPDATE`,
        [eventRow.id],
      );

      if (categoryRows.length === 0) {
        const { rows: [defaultCat] } = await client.query(
          `INSERT INTO ticket_categories (event_id, name, quantity, sort_order)
           VALUES ($1, 'General', 100, 0)
           RETURNING id, name, quantity, sort_order`,
          [eventRow.id],
        );
        categoryRows = [defaultCat];
      }

      const categories = categoryRows.map(serializeTicketCategory);
      const chosenCategory = requestedTicketId === 'default-general'
        ? categories[0]
        : categories.find((item) => item.id === requestedTicketId);

      if (!chosenCategory) {
        await client.query('ROLLBACK');
        return response.status(400).json({
          message: 'Please choose a valid ticket category.',
          fields: { _ticket: 'Select a valid ticket category.' },
        });
      }

      const { rows: countRows } = await client.query(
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

      const settings = {
        status: eventRow.status,
        registrationStart: eventRow.registration_start ? eventRow.registration_start.toISOString() : null,
        registrationEnd: eventRow.registration_end ? eventRow.registration_end.toISOString() : null,
        maxRegistrations: eventRow.max_registrations ?? null,
      };
      const availability = computeTicketAvailability(settings, categories, countsByCategoryId);

      if (!availability.canRegister) {
        await client.query('ROLLBACK');
        const reasonMessage = availability.registrationState === 'not_started'
          ? 'Registrations have not opened yet.'
          : availability.registrationState === 'ended'
            ? 'The registration window has ended.'
            : 'All tickets are sold out.';
        return response.status(409).json({ message: reasonMessage });
      }

      const chosenAvailability = availability.categories.find((item) => item.id === chosenCategory.id);
      if (!chosenAvailability || chosenAvailability.remaining <= 0) {
        await client.query('ROLLBACK');
        return response.status(409).json({ message: `${chosenCategory.name} tickets are sold out.` });
      }

      const { rows: fieldRows } = await client.query(
        `SELECT id, label, field_key, type, required, options, validation_rules, sort_order
         FROM form_fields
         WHERE event_id = $1
         ORDER BY sort_order ASC, id`,
        [eventRow.id],
      );
      const fields = fieldRows.length ? fieldRows.map(serializeFormField) : defaultFormFields();

      const { errors, sanitized } = validateFormResponses(fields, rawResponses);
      if (Object.keys(errors).length) {
        await client.query('ROLLBACK');
        return response.status(400).json({ message: 'Check the highlighted fields.', fields: errors });
      }

      const { participantName, participantEmail, participantPhone } = extractParticipantSummary(fields, sanitized);

      let inserted = null;
      for (let attempt = 0; attempt < 5; attempt++) {
        const code = generateRegistrationCode();
        const { rows: [row] } = await client.query(
          `INSERT INTO registrations (
             registration_code, event_id, ticket_category_id, ticket_category_name,
             participant_name, participant_email, participant_phone, responses
           ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb)
           ON CONFLICT (registration_code) DO NOTHING
           RETURNING id, registration_code, ticket_category_name, participant_name,
                     participant_email, participant_phone, responses, created_at`,
          [
            code,
            eventRow.id,
            chosenCategory.id,
            chosenCategory.name,
            participantName,
            participantEmail,
            participantPhone,
            JSON.stringify(sanitized),
          ],
        );
        if (row) {
          inserted = row;
          break;
        }
      }

      if (!inserted) {
        await client.query('ROLLBACK');
        return response.status(500).json({ message: 'Could not generate a registration ID. Please try again.' });
      }

      await client.query('COMMIT');

      publicEvent = serializePublicEvent(eventRow);
      savedRegistration = {
        id: inserted.id,
        registrationCode: inserted.registration_code,
        ticketCategoryName: inserted.ticket_category_name,
        participantName: inserted.participant_name,
        participantEmail: inserted.participant_email,
        participantPhone: inserted.participant_phone,
        responses: inserted.responses,
        createdAt: inserted.created_at.toISOString(),
      };
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }

    const mailResult = await sendRegistrationConfirmationEmail({
      registration: savedRegistration,
      event: publicEvent,
    });

    return response.status(201).json({
      registration: savedRegistration,
      event: publicEvent,
      emailSent: mailResult.sent,
    });
  });

  router.get('/events/:slug/registrations/:code', async (request, response) => {
    if (!database) {
      return response.status(503).json({ message: 'Registration services are temporarily unavailable.' });
    }

    const slug = String(request.params.slug ?? '').trim().toLowerCase();
    const code = String(request.params.code ?? '').trim().toUpperCase();

    const { rows: [row] } = await database.query(
      `SELECT r.id, r.registration_code, r.ticket_category_name, r.participant_name,
              r.participant_email, r.participant_phone, r.responses, r.created_at,
              e.id AS event_id, e.title, e.slug, e.description, e.category,
              e.event_date::text, e.start_time::text, e.end_time::text, e.time_zone,
              e.mode, e.venue, e.meeting_url, e.organizer_name, e.contact_email,
              e.contact_phone, e.status, e.updated_at,
              e.banner_image IS NOT NULL AS has_banner, e.logo_image IS NOT NULL AS has_logo
       FROM registrations r
       JOIN events e ON e.id = r.event_id
       WHERE e.slug = $1 AND r.registration_code = $2`,
      [slug, code],
    );

    if (!row) {
      return response.status(404).json({ message: 'Registration confirmation not found.' });
    }

    const { rows: fieldRows } = await database.query(
      `SELECT id, label, field_key, type, required, options, validation_rules, sort_order
       FROM form_fields
       WHERE event_id = $1
       ORDER BY sort_order ASC, id`,
      [row.event_id],
    );
    const fields = fieldRows.length ? fieldRows.map(serializeFormField) : defaultFormFields();

    return response.json({
      registration: {
        id: row.id,
        registrationCode: row.registration_code,
        ticketCategoryName: row.ticket_category_name,
        participantName: row.participant_name,
        participantEmail: row.participant_email,
        participantPhone: row.participant_phone,
        responses: row.responses,
        createdAt: row.created_at.toISOString(),
      },
      event: serializePublicEvent({ ...row, id: row.event_id }),
      fields,
    });
  });

  return router;
}
