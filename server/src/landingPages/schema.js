const hexColorPattern = /^#[0-9a-f]{6}$/i;
const validTemplates = new Set(['editorial', 'modern_split']);
const validFonts = new Set(['editorial', 'modern', 'classic']);
const validHeroStyles = new Set(['banner', 'compact']);
export const sectionTypes = ['about', 'schedule', 'speakers', 'sponsors', 'venue', 'faq', 'contact'];
const sectionTypeSet = new Set(sectionTypes);

const text = (value, max = 500) => (typeof value === 'string' ? value.trim().slice(0, max) : '');

export function defaultThemeConfig() {
  return {
    primaryColor: '#153c2d',
    accentColor: '#dbeaa9',
    backgroundColor: '#f4f5ef',
    fontFamily: 'editorial',
    heroStyle: 'banner',
  };
}

export function createDefaultSection(type, event = {}) {
  switch (type) {
    case 'about':
      return {
        id: 'about',
        type: 'about',
        title: 'About the Event',
        enabled: true,
        data: {
          body: event.description || 'Share what makes this event worth attending.',
        },
      };
    case 'schedule':
      return {
        id: 'schedule',
        type: 'schedule',
        title: 'Event Schedule',
        enabled: true,
        data: {
          items: [
            {
              time: event.startTime ? `${event.startTime}` : '09:30',
              title: 'Registration & Welcome',
              description: 'Check in, meet fellow attendees, and get settled.',
            },
            {
              time: event.endTime ? `${event.endTime}` : '17:00',
              title: 'Closing & Networking',
              description: 'Wrap-up takeaways and open networking.',
            },
          ],
        },
      };
    case 'speakers':
      return {
        id: 'speakers',
        type: 'speakers',
        title: 'Speakers & Guests',
        enabled: true,
        data: {
          items: [
            {
              name: event.organizerName || 'Featured Speaker',
              role: 'Keynote Speaker',
              bio: 'Add a short speaker bio and session topic.',
            },
          ],
        },
      };
    case 'sponsors':
      return {
        id: 'sponsors',
        type: 'sponsors',
        title: 'Sponsors & Partners',
        enabled: true,
        data: {
          items: [
            {
              name: 'Community Partner',
              tier: 'Gold Sponsor',
              website: '',
            },
          ],
        },
      };
    case 'venue':
      return {
        id: 'venue',
        type: 'venue',
        title: 'Venue Details',
        enabled: true,
        data: {
          heading: event.mode === 'online' ? 'Online Session Access' : (event.venue || 'Event Venue'),
          details: event.mode === 'online'
            ? 'The meeting link will be shared with registered participants and available on the event day.'
            : 'Doors open 30 minutes before the start time. Bring your registration ID for check-in.',
        },
      };
    case 'faq':
      return {
        id: 'faq',
        type: 'faq',
        title: 'Frequently Asked Questions',
        enabled: true,
        data: {
          items: [
            {
              question: 'How much does registration cost?',
              answer: 'All registrations for this event are completely free.',
            },
            {
              question: 'Will I receive a confirmation after registering?',
              answer: 'Yes, you will receive a unique registration ID immediately after submitting the form.',
            },
          ],
        },
      };
    case 'contact':
      return {
        id: 'contact',
        type: 'contact',
        title: 'Contact Information',
        enabled: true,
        data: {
          organizerName: event.organizerName || '',
          email: event.contactEmail || '',
          phone: event.contactPhone || '',
          notes: 'Reach out to the organizing team for accessibility requests or group inquiries.',
        },
      };
    default:
      return null;
  }
}

export function buildDefaultLandingPage(event) {
  return {
    templateId: 'editorial',
    themeConfig: defaultThemeConfig(),
    headline: event.title,
    subheadline: `${event.category} · ${event.mode === 'online' ? 'Online Event' : 'In-Person Event'}`,
    description: event.description,
    highlights: [
      'Free registration with instant confirmation ID',
      'Live sessions and community networking',
      'Curated schedule with speakers and Q&A',
    ],
    sections: sectionTypes.map((type) => createDefaultSection(type, event)),
    customBannerUrl: null,
  };
}

function sanitizeSectionData(type, rawData = {}) {
  switch (type) {
    case 'about':
      return { body: text(rawData.body, 4000) };
    case 'schedule':
      return {
        items: (Array.isArray(rawData.items) ? rawData.items : []).slice(0, 30).map((item) => ({
          time: text(item?.time, 60),
          title: text(item?.title, 140),
          description: text(item?.description, 500),
        })),
      };
    case 'speakers':
      return {
        items: (Array.isArray(rawData.items) ? rawData.items : []).slice(0, 30).map((item) => ({
          name: text(item?.name, 120),
          role: text(item?.role, 120),
          bio: text(item?.bio, 500),
        })),
      };
    case 'sponsors':
      return {
        items: (Array.isArray(rawData.items) ? rawData.items : []).slice(0, 30).map((item) => ({
          name: text(item?.name, 120),
          tier: text(item?.tier, 80),
          website: text(item?.website, 300),
        })),
      };
    case 'venue':
      return {
        heading: text(rawData.heading, 240),
        details: text(rawData.details, 1000),
      };
    case 'faq':
      return {
        items: (Array.isArray(rawData.items) ? rawData.items : []).slice(0, 30).map((item) => ({
          question: text(item?.question, 240),
          answer: text(item?.answer, 1000),
        })),
      };
    case 'contact':
      return {
        organizerName: text(rawData.organizerName, 120),
        email: text(rawData.email, 254),
        phone: text(rawData.phone, 32),
        notes: text(rawData.notes, 500),
      };
    default:
      return {};
  }
}

export function validateLandingPage(input = {}) {
  const errors = {};
  const headline = text(input.headline, 160);
  const subheadline = text(input.subheadline, 240);
  const description = text(input.description, 4000);

  if (!headline) errors.headline = 'Enter a landing page headline.';
  if (!description) errors.description = 'Enter an event overview description.';

  const defaults = defaultThemeConfig();
  const rawTheme = input.themeConfig ?? {};
  const themeConfig = {
    primaryColor: hexColorPattern.test(rawTheme.primaryColor) ? rawTheme.primaryColor : defaults.primaryColor,
    accentColor: hexColorPattern.test(rawTheme.accentColor) ? rawTheme.accentColor : defaults.accentColor,
    backgroundColor: hexColorPattern.test(rawTheme.backgroundColor) ? rawTheme.backgroundColor : defaults.backgroundColor,
    fontFamily: validFonts.has(rawTheme.fontFamily) ? rawTheme.fontFamily : defaults.fontFamily,
    heroStyle: validHeroStyles.has(rawTheme.heroStyle) ? rawTheme.heroStyle : defaults.heroStyle,
  };

  const highlights = (Array.isArray(input.highlights) ? input.highlights : [])
    .map((item) => text(item, 200))
    .filter(Boolean)
    .slice(0, 12);

  const seenIds = new Set();
  const sections = [];
  for (const rawSection of Array.isArray(input.sections) ? input.sections : []) {
    if (!sectionTypeSet.has(rawSection?.type)) continue;
    const id = text(rawSection.id, 64) || rawSection.type;
    if (seenIds.has(id)) continue;
    seenIds.add(id);
    sections.push({
      id,
      type: rawSection.type,
      title: text(rawSection.title, 120) || 'Section',
      enabled: rawSection.enabled !== false,
      data: sanitizeSectionData(rawSection.type, rawSection.data),
    });
  }

  return {
    errors,
    value: {
      templateId: validTemplates.has(input.templateId) ? input.templateId : 'editorial',
      themeConfig,
      headline,
      subheadline,
      description,
      highlights,
      sections,
    },
  };
}
