import { DynamicRegistrationForm } from '../forms/DynamicRegistrationForm.jsx';

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'long', timeZone: 'UTC' });

const fontMap = {
  editorial: {
    display: 'Georgia, "Times New Roman", serif',
    body: '"Segoe UI", system-ui, sans-serif',
  },
  modern: {
    display: '"Segoe UI", system-ui, sans-serif',
    body: '"Segoe UI", system-ui, sans-serif',
  },
  classic: {
    display: 'Georgia, "Times New Roman", serif',
    body: 'Georgia, "Times New Roman", serif',
  },
};

function renderSectionBody(section, event, landingPage) {
  const data = section.data ?? {};
  switch (section.type) {
    case 'about':
      return (
        <div className="lp-about">
          <p className="lp-prose">{data.body || landingPage.description}</p>
        </div>
      );
    case 'schedule': {
      const items = data.items ?? [];
      if (!items.length) return <p className="lp-empty">No schedule items added yet.</p>;
      return (
        <ol className="lp-schedule-list">
          {items.map((item, index) => (
            <li className="lp-schedule-item" key={index}>
              <span className="lp-schedule-time">{item.time || 'TBA'}</span>
              <div className="min-w-0">
                <h3 className="lp-item-title">{item.title || 'Session'}</h3>
                {item.description && <p className="lp-item-desc">{item.description}</p>}
              </div>
            </li>
          ))}
        </ol>
      );
    }
    case 'speakers': {
      const items = data.items ?? [];
      if (!items.length) return <p className="lp-empty">No speakers added yet.</p>;
      return (
        <div className="lp-card-grid">
          {items.map((speaker, index) => (
            <article className="lp-card" key={index}>
              <div className="lp-avatar" aria-hidden="true">
                {(speaker.name || 'S').trim().charAt(0).toUpperCase()}
              </div>
              <h3 className="lp-item-title">{speaker.name || 'Speaker'}</h3>
              {speaker.role && <p className="lp-item-meta">{speaker.role}</p>}
              {speaker.bio && <p className="lp-item-desc">{speaker.bio}</p>}
            </article>
          ))}
        </div>
      );
    }
    case 'sponsors': {
      const items = data.items ?? [];
      if (!items.length) return <p className="lp-empty">No sponsors added yet.</p>;
      return (
        <div className="lp-card-grid">
          {items.map((sponsor, index) => (
            <article className="lp-card lp-sponsor-card" key={index}>
              {sponsor.tier && <span className="lp-tier-badge">{sponsor.tier}</span>}
              <h3 className="lp-item-title">{sponsor.name || 'Sponsor'}</h3>
              {sponsor.website && (
                <a
                  className="lp-link"
                  href={/^https?:\/\//i.test(sponsor.website) ? sponsor.website : `https://${sponsor.website}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  {sponsor.website}
                </a>
              )}
            </article>
          ))}
        </div>
      );
    }
    case 'venue':
      return (
        <div className="lp-card">
          <p className="lp-item-meta">{event.mode === 'online' ? 'Online event' : 'In-person venue'}</p>
          <h3 className="lp-item-title mt-1">
            {data.heading || (event.mode === 'online' ? 'Online Session' : event.venue)}
          </h3>
          {data.details && <p className="lp-item-desc mt-2">{data.details}</p>}
        </div>
      );
    case 'faq': {
      const items = data.items ?? [];
      if (!items.length) return <p className="lp-empty">No FAQs added yet.</p>;
      return (
        <div className="lp-faq-list">
          {items.map((faq, index) => (
            <details className="lp-faq-item" key={index} open={index === 0}>
              <summary className="lp-faq-question">{faq.question || 'Question'}</summary>
              <p className="lp-faq-answer">{faq.answer || 'Answer'}</p>
            </details>
          ))}
        </div>
      );
    }
    case 'contact':
      return (
        <div className="lp-card lp-contact-card">
          <dl className="lp-contact-grid">
            <div>
              <dt>Organizer</dt>
              <dd>{data.organizerName || event.organizerName}</dd>
            </div>
            <div>
              <dt>Email</dt>
              <dd>{data.email || event.contactEmail}</dd>
            </div>
            <div>
              <dt>Phone</dt>
              <dd>{data.phone || event.contactPhone}</dd>
            </div>
          </dl>
          {data.notes && <p className="lp-item-desc mt-3">{data.notes}</p>}
        </div>
      );
    default:
      return null;
  }
}

export function LandingPageRenderer({ event, landingPage, formFields = [], ticketSummary = null, bannerPreviewUrl, children }) {
  const theme = landingPage.themeConfig ?? {};
  const fonts = fontMap[theme.fontFamily] ?? fontMap.editorial;
  const heroBanner = bannerPreviewUrl || landingPage.customBannerUrl || event.bannerUrl;
  const compactHero = theme.heroStyle === 'compact';

  const styleVars = {
    '--lp-primary': theme.primaryColor || '#153c2d',
    '--lp-accent': theme.accentColor || '#dbeaa9',
    '--lp-bg': theme.backgroundColor || '#f4f5ef',
    '--lp-font-display': fonts.display,
    '--lp-font-body': fonts.body,
  };

  const formattedDate = event.eventDate
    ? dateFormat.format(new Date(`${event.eventDate}T00:00:00Z`))
    : '';
  const isSplitTemplate = landingPage.templateId === 'modern_split';

  const registrationBlock = (
    <section id="lp-registration" className="lp-section lp-registration-slot" aria-label="Event registration">
      {children ?? (
        <DynamicRegistrationForm
          fields={formFields}
          ticketSummary={ticketSummary}
          previewMode
          submitLabel="Register for free"
        />
      )}
    </section>
  );

  if (isSplitTemplate) {
    return (
      <div className="lp-root lp-template-split" style={styleVars}>
        <header className="lp-split-hero">
          <div className="lp-container lp-split-hero-grid">
            <div className="lp-hero-inner">
              <div className="lp-hero-badges">
                {event.logoUrl && <img className="lp-event-logo" src={event.logoUrl} alt="" />}
                <span className="lp-category-pill">{event.category}</span>
                <span className="lp-mode-pill lp-mode-pill-dark">{event.mode === 'online' ? 'Online' : 'In person'}</span>
              </div>
              <h1 className="lp-hero-title lp-split-title">{landingPage.headline || event.title}</h1>
              {landingPage.subheadline && <p className="lp-split-subtitle">{landingPage.subheadline}</p>}
              <p className="lp-split-meta">
                {formattedDate} · {event.startTime}–{event.endTime} ({event.timeZone})
                {event.mode === 'offline' && event.venue ? ` · ${event.venue}` : ''}
              </p>
              <p className="lp-prose">{landingPage.description || event.description}</p>
              {landingPage.highlights?.length > 0 && (
                <ul className="lp-highlights-list mt-2">
                  {landingPage.highlights.map((highlight, index) => (
                    <li className="lp-highlight-chip" key={index}>{highlight}</li>
                  ))}
                </ul>
              )}
            </div>
            {heroBanner && (
              <div className="lp-split-banner-wrap">
                <img className="lp-split-banner" src={heroBanner} alt="" />
              </div>
            )}
          </div>
        </header>

        <div className="lp-container lp-split-body">
          <div className="lp-sections lp-split-sections">
            {(landingPage.sections ?? [])
              .filter((section) => section.enabled !== false)
              .map((section) => (
                <section className="lp-section" key={section.id} aria-labelledby={`lp-sec-${section.id}`}>
                  <h2 className="lp-section-title" id={`lp-sec-${section.id}`}>{section.title}</h2>
                  {renderSectionBody(section, event, landingPage)}
                </section>
              ))}
          </div>
          <aside className="lp-split-sidebar">
            {registrationBlock}
          </aside>
        </div>
      </div>
    );
  }

  return (
    <div className="lp-root" style={styleVars}>
      <header
        className={compactHero ? 'lp-hero lp-hero-compact' : 'lp-hero'}
        style={heroBanner && !compactHero ? {
          backgroundImage: `linear-gradient(180deg, rgba(16, 40, 30, 0.55), rgba(16, 40, 30, 0.88)), url("${heroBanner}")`,
        } : undefined}
      >
        <div className="lp-container lp-hero-inner">
          <div className="lp-hero-badges">
            {event.logoUrl && <img className="lp-event-logo" src={event.logoUrl} alt="" />}
            <span className="lp-category-pill">{event.category}</span>
            <span className="lp-mode-pill">{event.mode === 'online' ? 'Online' : 'In person'}</span>
          </div>
          <h1 className="lp-hero-title">{landingPage.headline || event.title}</h1>
          {landingPage.subheadline && <p className="lp-hero-subtitle">{landingPage.subheadline}</p>}
          <p className="lp-hero-meta">
            {formattedDate} · {event.startTime}–{event.endTime} ({event.timeZone})
            {event.mode === 'offline' && event.venue ? ` · ${event.venue}` : ''}
          </p>
          <p className="lp-hero-description">{landingPage.description || event.description}</p>
          <div className="lp-hero-actions">
            <a className="lp-cta-button" href="#lp-registration">Register for free</a>
          </div>
        </div>
      </header>

      {landingPage.highlights?.length > 0 && (
        <section className="lp-highlights-band" aria-label="Event highlights">
          <div className="lp-container">
            <ul className="lp-highlights-list">
              {landingPage.highlights.map((highlight, index) => (
                <li className="lp-highlight-chip" key={index}>{highlight}</li>
              ))}
            </ul>
          </div>
        </section>
      )}

      <div className="lp-container lp-sections">
        {(landingPage.sections ?? [])
          .filter((section) => section.enabled !== false)
          .map((section) => (
            <section className="lp-section" key={section.id} aria-labelledby={`lp-sec-${section.id}`}>
              <h2 className="lp-section-title" id={`lp-sec-${section.id}`}>{section.title}</h2>
              {renderSectionBody(section, event, landingPage)}
            </section>
          ))}

        {(event.promoVideoUrl || event.galleryUrls?.length > 0) && (
          <section className="lp-section" aria-label="Event media">
            <h2 className="lp-section-title">Media & Highlights</h2>
            {event.promoVideoUrl && (
              <div className="lp-card mb-3">
                <p className="lp-item-meta">Promotional Video</p>
                <a className="lp-link" href={event.promoVideoUrl} target="_blank" rel="noreferrer">
                  Watch promotional video
                </a>
              </div>
            )}
            {event.galleryUrls?.length > 0 && (
              <div className="lp-card-grid">
                {event.galleryUrls.map((url, idx) => (
                  <div className="lp-card p-2" key={idx}>
                    <img src={url} alt="" className="w-full h-44 object-cover rounded-lg" />
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        <section id="lp-registration" className="lp-section lp-registration-slot" aria-label="Event registration">
          {children ?? (
            <DynamicRegistrationForm
              fields={formFields}
              ticketSummary={ticketSummary}
              previewMode
              submitLabel="Register for free"
            />
          )}
        </section>
      </div>
    </div>
  );
}
