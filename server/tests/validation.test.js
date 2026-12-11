import assert from 'node:assert/strict';
import test from 'node:test';
import { normalizeSlug, validateEvent } from '../src/events/validation.js';
import { validateFormFieldsPayload, validateFormResponses } from '../src/formFields/schema.js';
import { validateLandingPage } from '../src/landingPages/schema.js';
import { computeTicketAvailability, validateTicketsPayload } from '../src/tickets/schema.js';

test('normalizeSlug produces URL-safe lowercase slugs', () => {
  assert.equal(normalizeSlug('TechFest 2027 — Main!'), 'techfest-2027-main');
  assert.equal(normalizeSlug('   Hello   World  '), 'hello-world');
});

test('validateEvent enforces schedule, mode, and optional promoVideoUrl', () => {
  const valid = validateEvent({
    title: 'Annual Summit',
    slug: 'annual-summit',
    description: 'Community event',
    category: 'Conference',
    eventDate: '2027-05-10',
    startTime: '09:00',
    endTime: '17:00',
    timeZone: 'UTC',
    mode: 'offline',
    venue: 'Main Auditorium',
    promoVideoUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    organizerName: 'Acme Org',
    contactEmail: 'team@acme.test',
    contactPhone: '+1 555 123 4567',
  });
  assert.deepEqual(valid.errors, {});

  const invalid = validateEvent({
    title: 'Bad Time',
    description: 'Test',
    category: 'Meetup',
    eventDate: '2027-05-10',
    startTime: '17:00',
    endTime: '09:00',
    timeZone: 'UTC',
    mode: 'online',
    meetingUrl: 'not-a-url',
    organizerName: 'Acme Org',
    contactEmail: 'bad-email',
    contactPhone: '123',
  });
  assert.ok(invalid.errors.endTime);
  assert.ok(invalid.errors.meetingUrl);
  assert.ok(invalid.errors.contactEmail);
  assert.ok(invalid.errors.contactPhone);
});

test('form schema validates custom minLength/maxLength and min/max number rules', () => {
  const { error, fields } = validateFormFieldsPayload([
    {
      label: 'Full Name',
      fieldKey: 'full_name',
      type: 'short_text',
      required: true,
      validationRules: { minLength: 3, maxLength: 40 },
    },
    {
      label: 'Age',
      fieldKey: 'age',
      type: 'number',
      required: true,
      validationRules: { min: 18, max: 99 },
    },
    {
      label: 'Resume',
      fieldKey: 'resume',
      type: 'file',
      required: false,
    },
  ]);

  assert.equal(error, null);
  assert.equal(fields.length, 3);

  const bad = validateFormResponses(fields, { full_name: 'Al', age: '15' });
  assert.ok(bad.errors.full_name);
  assert.ok(bad.errors.age);

  const good = validateFormResponses(fields, { full_name: 'Alice', age: '24' });
  assert.deepEqual(good.errors, {});
});

test('computeTicketAvailability enforces per-tier and overall maxRegistrations caps', () => {
  const { error, value } = validateTicketsPayload({
    categories: [
      { id: 'cat-1', name: 'General', quantity: 50 },
      { id: 'cat-2', name: 'VIP', quantity: 20 },
    ],
    maxRegistrations: 60,
  });
  assert.equal(error, null);
  assert.equal(value.maxRegistrations, 60);

  const availability = computeTicketAvailability(
    { status: 'published', maxRegistrations: 60 },
    value.categories,
    { 'cat-1': 50, 'cat-2': 10 },
  );
  assert.equal(availability.totalCapacity, 60);
  assert.equal(availability.overallRemaining, 0);
  assert.equal(availability.registrationState, 'sold_out');
  assert.equal(availability.canRegister, false);
});

test('validateLandingPage supports both editorial and modern_split templates', () => {
  const result = validateLandingPage({
    templateId: 'modern_split',
    headline: 'TechFest 2027',
    description: 'Join us!',
    sections: [{ id: 'about', type: 'about', title: 'About', enabled: true, data: { body: 'Hello' } }],
  });
  assert.deepEqual(result.errors, {});
  assert.equal(result.value.templateId, 'modern_split');
});
