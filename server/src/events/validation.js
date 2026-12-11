const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const phonePattern = /^\+?[0-9().\s-]+$/;
const timePattern = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function normalizeSlug(value = '') {
  return String(value)
    .normalize('NFKD')
    .toLowerCase()
    .replace(/\p{Mark}/gu, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 100)
    .replace(/-+$/, '');
}

function validDate(value) {
  if (!/^(?!0000)\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value;
}

function validTimeZone(value) {
  if (!value || value.length > 100 || /^[+-]/.test(value)) return false;
  try {
    new Intl.DateTimeFormat('en', { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

function validMeetingUrl(value) {
  if (!value || value.length > 2048 || /\s/.test(value)) return false;
  try {
    const url = new URL(value);
    return /^https?:\/\//i.test(value) && Boolean(url.hostname) && !url.username && !url.password;
  } catch {
    return false;
  }
}

const textFields = {
  title: [120, 'an event name'],
  description: [4000, 'an event description'],
  category: [80, 'an event category'],
  organizerName: [120, 'an organizer name'],
};

export function validateEvent(body = {}) {
  const values = Object.fromEntries(
    [...Object.keys(textFields), 'slug', 'eventDate', 'startTime', 'endTime', 'timeZone',
      'mode', 'venue', 'meetingUrl', 'promoVideoUrl', 'contactEmail', 'contactPhone']
      .map((name) => [name, typeof body[name] === 'string' ? body[name].trim() : '']),
  );
  const errors = {};

  for (const [name, [limit, label]] of Object.entries(textFields)) {
    if (!values[name] || values[name].length > limit) {
      errors[name] = `Enter ${label} of up to ${limit} characters.`;
    }
  }

  if (values.slug) {
    if (values.slug.length < 2 || values.slug.length > 100 || !slugPattern.test(values.slug)) {
      errors.slug = 'Use 2 to 100 lowercase letters, numbers, and hyphens for the event URL.';
    }
  }

  if (!validDate(values.eventDate)) errors.eventDate = 'Choose a valid event date.';
  if (!timePattern.test(values.startTime)) errors.startTime = 'Choose a valid start time.';
  if (!timePattern.test(values.endTime)) errors.endTime = 'Choose a valid end time.';
  if (!errors.startTime && !errors.endTime && values.endTime <= values.startTime) {
    errors.endTime = 'End time must be later than the start time on the event date.';
  }
  if (!validTimeZone(values.timeZone)) errors.timeZone = 'Choose a valid time zone.';

  if (values.mode === 'offline') {
    if (!values.venue || values.venue.length > 240) errors.venue = 'Enter a venue of up to 240 characters.';
  } else if (values.mode === 'online') {
    if (!validMeetingUrl(values.meetingUrl)) errors.meetingUrl = 'Enter a meeting link beginning with http:// or https://.';
  } else {
    errors.mode = 'Choose whether the event is online or in person.';
  }

  values.contactEmail = values.contactEmail.toLowerCase();
  if (!emailPattern.test(values.contactEmail) || values.contactEmail.length > 254) {
    errors.contactEmail = 'Enter a valid contact email.';
  }
  const digits = values.contactPhone.replace(/\D/g, '').length;
  if (!phonePattern.test(values.contactPhone) || values.contactPhone.length > 32 || digits < 7 || digits > 15) {
    errors.contactPhone = 'Enter a contact phone number with 7 to 15 digits.';
  }

  if (values.promoVideoUrl && !validMeetingUrl(values.promoVideoUrl)) {
    errors.promoVideoUrl = 'Enter a promotional video link beginning with http:// or https://.';
  }

  return {
    errors,
    values: {
      ...values,
      venue: values.mode === 'offline' ? values.venue : null,
      meetingUrl: values.mode === 'online' ? values.meetingUrl : null,
      promoVideoUrl: values.promoVideoUrl || null,
    },
  };
}
