import { hashPassword } from '../src/auth/passwords.js';
import { createDatabasePool } from '../src/db.js';
import { defaultFormFields } from '../src/formFields/schema.js';
import { buildDefaultLandingPage } from '../src/landingPages/schema.js';

const DEMO_EMAIL = 'demo@eventflow.test';
const DEMO_PASSWORD = 'DemoOrganizer2026!';

async function seed() {
  const database = createDatabasePool(process.env.DATABASE_URL);
  if (!database) {
    throw new Error('DATABASE_URL must be set in server/.env before seeding.');
  }

  try {
    const passwordHash = await hashPassword(DEMO_PASSWORD);

    let { rows: [org] } = await database.query(
      `INSERT INTO organizations (name, email, phone, password_hash, description)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (lower(email)) DO NOTHING
       RETURNING id, name, email`,
      [
        'Acme Tech Collective',
        DEMO_EMAIL,
        '+1 555 019 2026',
        passwordHash,
        'Community organizer hosting developer conferences, workshops, and hackathons.',
      ],
    );

    if (!org) {
      ({ rows: [org] } = await database.query(
        'SELECT id, name, email FROM organizations WHERE lower(email) = $1',
        [DEMO_EMAIL],
      ));
    }

    const { rows: [existingEvent] } = await database.query(
      'SELECT id FROM events WHERE slug = $1',
      ['techfest-2027'],
    );

    if (!existingEvent && org) {
      const { rows: [event] } = await database.query(
        `INSERT INTO events (
           organization_id, title, slug, description, category, event_date, start_time, end_time,
           time_zone, mode, venue, organizer_name, contact_email, contact_phone, status
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)
         RETURNING id, title, slug, description, category, event_date::text, start_time::text,
                   end_time::text, time_zone, mode, venue, organizer_name, contact_email, contact_phone`,
        [
          org.id,
          'TechFest 2027',
          'techfest-2027',
          'A full-day community conference covering web engineering, AI systems, and product design.',
          'Conference',
          '2027-03-15',
          '09:30',
          '17:00',
          'UTC',
          'offline',
          'Grand Innovation Hall, San Francisco',
          'Acme Tech Collective',
          DEMO_EMAIL,
          '+1 555 019 2026',
          'published',
        ],
      );

      const defaultPage = buildDefaultLandingPage({
        ...event,
        eventDate: event.event_date,
        startTime: event.start_time.slice(0, 5),
        endTime: event.end_time.slice(0, 5),
        organizerName: event.organizer_name,
        contactEmail: event.contact_email,
        contactPhone: event.contact_phone,
      });

      await database.query(
        `INSERT INTO landing_pages (event_id, template_id, theme_config, headline, subheadline, description, highlights, sections)
         VALUES ($1, $2, $3::jsonb, $4, $5, $6, $7::jsonb, $8::jsonb)
         ON CONFLICT (event_id) DO NOTHING`,
        [
          event.id,
          defaultPage.templateId,
          JSON.stringify(defaultPage.themeConfig),
          defaultPage.headline,
          defaultPage.subheadline,
          defaultPage.description,
          JSON.stringify(defaultPage.highlights),
          JSON.stringify(defaultPage.sections),
        ],
      );

      const fields = defaultFormFields();
      for (let i = 0; i < fields.length; i++) {
        const field = fields[i];
        await database.query(
          `INSERT INTO form_fields (event_id, label, field_key, type, required, options, validation_rules, sort_order)
           VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7::jsonb, $8)
           ON CONFLICT (event_id, field_key) DO NOTHING`,
          [event.id, field.label, field.fieldKey, field.type, field.required, JSON.stringify(field.options), '{}', i],
        );
      }

      const tiers = [
        ['General', 100, 0],
        ['Student Pass', 50, 1],
        ['VIP', 25, 2],
      ];
      for (const [name, quantity, sortOrder] of tiers) {
        await database.query(
          `INSERT INTO ticket_categories (event_id, name, quantity, sort_order)
           VALUES ($1, $2, $3, $4)`,
          [event.id, name, quantity, sortOrder],
        );
      }
    }

    console.log(`Seed complete. Demo organizer: ${DEMO_EMAIL} / ${DEMO_PASSWORD}`);
  } finally {
    await database.end();
  }
}

seed().catch((error) => {
  console.error('Seed failed:', error);
  process.exit(1);
});
