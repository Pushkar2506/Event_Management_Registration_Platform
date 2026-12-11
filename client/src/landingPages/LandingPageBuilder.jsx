import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { apiRequest } from '../api.js';
import { useEventImage } from '../events/EventFields.jsx';
import { LandingPageRenderer } from './LandingPageRenderer.jsx';

const sectionCatalog = [
  { type: 'about', label: 'About the Event' },
  { type: 'schedule', label: 'Event Schedule' },
  { type: 'speakers', label: 'Speakers / Guests' },
  { type: 'sponsors', label: 'Sponsors' },
  { type: 'venue', label: 'Venue Details' },
  { type: 'faq', label: 'FAQs' },
  { type: 'contact', label: 'Contact Information' },
];

const colorPresets = [
  { name: 'Forest', primaryColor: '#153c2d', accentColor: '#dbeaa9', backgroundColor: '#f4f5ef' },
  { name: 'Ocean', primaryColor: '#14365d', accentColor: '#bae6fd', backgroundColor: '#f3f7fb' },
  { name: 'Terracotta', primaryColor: '#6d2e1d', accentColor: '#fed7aa', backgroundColor: '#fbf6f2' },
  { name: 'Indigo', primaryColor: '#27235c', accentColor: '#ddd6fe', backgroundColor: '#f5f4fb' },
];

function createEmptySection(type, event) {
  const label = sectionCatalog.find((entry) => entry.type === type)?.label ?? 'Section';
  switch (type) {
    case 'about':
      return { id: 'about', type, title: label, enabled: true, data: { body: event?.description ?? '' } };
    case 'schedule':
      return { id: 'schedule', type, title: label, enabled: true, data: { items: [{ time: '10:00', title: '', description: '' }] } };
    case 'speakers':
      return { id: 'speakers', type, title: label, enabled: true, data: { items: [{ name: '', role: '', bio: '' }] } };
    case 'sponsors':
      return { id: 'sponsors', type, title: label, enabled: true, data: { items: [{ name: '', tier: '', website: '' }] } };
    case 'venue':
      return { id: 'venue', type, title: label, enabled: true, data: { heading: event?.venue ?? '', details: '' } };
    case 'faq':
      return { id: 'faq', type, title: label, enabled: true, data: { items: [{ question: '', answer: '' }] } };
    case 'contact':
      return {
        id: 'contact',
        type,
        title: label,
        enabled: true,
        data: {
          organizerName: event?.organizerName ?? '',
          email: event?.contactEmail ?? '',
          phone: event?.contactPhone ?? '',
          notes: '',
        },
      };
    default:
      return null;
  }
}

function SectionItemsEditor({ section, onUpdateData }) {
  const data = section.data ?? {};

  if (section.type === 'about') {
    return (
      <textarea
        className="form-input"
        rows={4}
        maxLength={4000}
        value={data.body ?? ''}
        placeholder="Describe your event in detail..."
        onChange={(change) => onUpdateData({ ...data, body: change.target.value })}
      />
    );
  }

  if (section.type === 'venue') {
    return (
      <>
        <input
          className="form-input"
          maxLength={240}
          placeholder="Venue name or online instructions"
          value={data.heading ?? ''}
          onChange={(change) => onUpdateData({ ...data, heading: change.target.value })}
        />
        <textarea
          className="form-input"
          rows={3}
          maxLength={1000}
          placeholder="Directions, parking, or access notes..."
          value={data.details ?? ''}
          onChange={(change) => onUpdateData({ ...data, details: change.target.value })}
        />
      </>
    );
  }

  if (section.type === 'contact') {
    return (
      <>
        <input
          className="form-input"
          maxLength={120}
          placeholder="Organizer name"
          value={data.organizerName ?? ''}
          onChange={(change) => onUpdateData({ ...data, organizerName: change.target.value })}
        />
        <input
          className="form-input"
          type="email"
          maxLength={254}
          placeholder="Contact email"
          value={data.email ?? ''}
          onChange={(change) => onUpdateData({ ...data, email: change.target.value })}
        />
        <input
          className="form-input"
          type="tel"
          maxLength={32}
          placeholder="Contact phone"
          value={data.phone ?? ''}
          onChange={(change) => onUpdateData({ ...data, phone: change.target.value })}
        />
        <textarea
          className="form-input"
          rows={2}
          maxLength={500}
          placeholder="Additional contact notes..."
          value={data.notes ?? ''}
          onChange={(change) => onUpdateData({ ...data, notes: change.target.value })}
        />
      </>
    );
  }

  const items = data.items ?? [];
  function updateItem(index, patch) {
    const next = items.map((item, idx) => (idx === index ? { ...item, ...patch } : item));
    onUpdateData({ ...data, items: next });
  }
  function removeItem(index) {
    onUpdateData({ ...data, items: items.filter((_, idx) => idx !== index) });
  }
  function addItem(blank) {
    onUpdateData({ ...data, items: [...items, blank] });
  }

  if (section.type === 'schedule') {
    return (
      <>
        {items.map((item, index) => (
          <div className="builder-item-box" key={index}>
            <div className="event-field-row">
              <input
                className="form-input"
                maxLength={60}
                placeholder="Time (e.g. 10:00 AM)"
                value={item.time}
                onChange={(change) => updateItem(index, { time: change.target.value })}
              />
              <input
                className="form-input"
                maxLength={140}
                placeholder="Session title"
                value={item.title}
                onChange={(change) => updateItem(index, { title: change.target.value })}
              />
            </div>
            <input
              className="form-input"
              maxLength={500}
              placeholder="Short session description"
              value={item.description}
              onChange={(change) => updateItem(index, { description: change.target.value })}
            />
            <button type="button" className="builder-mini-btn justify-self-start" onClick={() => removeItem(index)}>
              Remove slot
            </button>
          </div>
        ))}
        <button
          type="button"
          className="builder-mini-btn justify-self-start"
          onClick={() => addItem({ time: '', title: '', description: '' })}
        >
          + Add schedule slot
        </button>
      </>
    );
  }

  if (section.type === 'speakers') {
    return (
      <>
        {items.map((item, index) => (
          <div className="builder-item-box" key={index}>
            <div className="event-field-row">
              <input
                className="form-input"
                maxLength={120}
                placeholder="Speaker name"
                value={item.name}
                onChange={(change) => updateItem(index, { name: change.target.value })}
              />
              <input
                className="form-input"
                maxLength={120}
                placeholder="Role / Title"
                value={item.role}
                onChange={(change) => updateItem(index, { role: change.target.value })}
              />
            </div>
            <textarea
              className="form-input"
              rows={2}
              maxLength={500}
              placeholder="Speaker bio"
              value={item.bio}
              onChange={(change) => updateItem(index, { bio: change.target.value })}
            />
            <button type="button" className="builder-mini-btn justify-self-start" onClick={() => removeItem(index)}>
              Remove speaker
            </button>
          </div>
        ))}
        <button
          type="button"
          className="builder-mini-btn justify-self-start"
          onClick={() => addItem({ name: '', role: '', bio: '' })}
        >
          + Add speaker
        </button>
      </>
    );
  }

  if (section.type === 'sponsors') {
    return (
      <>
        {items.map((item, index) => (
          <div className="builder-item-box" key={index}>
            <div className="event-field-row">
              <input
                className="form-input"
                maxLength={120}
                placeholder="Sponsor name"
                value={item.name}
                onChange={(change) => updateItem(index, { name: change.target.value })}
              />
              <input
                className="form-input"
                maxLength={80}
                placeholder="Tier (e.g. Gold)"
                value={item.tier}
                onChange={(change) => updateItem(index, { tier: change.target.value })}
              />
            </div>
            <input
              className="form-input"
              maxLength={300}
              placeholder="Website URL (optional)"
              value={item.website}
              onChange={(change) => updateItem(index, { website: change.target.value })}
            />
            <button type="button" className="builder-mini-btn justify-self-start" onClick={() => removeItem(index)}>
              Remove sponsor
            </button>
          </div>
        ))}
        <button
          type="button"
          className="builder-mini-btn justify-self-start"
          onClick={() => addItem({ name: '', tier: '', website: '' })}
        >
          + Add sponsor
        </button>
      </>
    );
  }

  if (section.type === 'faq') {
    return (
      <>
        {items.map((item, index) => (
          <div className="builder-item-box" key={index}>
            <input
              className="form-input"
              maxLength={240}
              placeholder="Question"
              value={item.question}
              onChange={(change) => updateItem(index, { question: change.target.value })}
            />
            <textarea
              className="form-input"
              rows={2}
              maxLength={1000}
              placeholder="Answer"
              value={item.answer}
              onChange={(change) => updateItem(index, { answer: change.target.value })}
            />
            <button type="button" className="builder-mini-btn justify-self-start" onClick={() => removeItem(index)}>
              Remove FAQ
            </button>
          </div>
        ))}
        <button
          type="button"
          className="builder-mini-btn justify-self-start"
          onClick={() => addItem({ question: '', answer: '' })}
        >
          + Add FAQ
        </button>
      </>
    );
  }

  return null;
}

export function LandingPageBuilder({ onUnauthorized }) {
  const { id } = useParams();
  const [state, setState] = useState({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const [page, setPage] = useState(null);
  const [tab, setTab] = useState('content');
  const [mobilePane, setMobilePane] = useState('editor');
  const [fullPreview, setFullPreview] = useState(false);
  const [saving, setSaving] = useState(false);
  const [statusPending, setStatusPending] = useState(false);
  const [saveNotice, setSaveNotice] = useState('');
  const [saveError, setSaveError] = useState('');
  const [removeCustomBanner, setRemoveCustomBanner] = useState(false);
  const [dragIndex, setDragIndex] = useState(null);
  const customBanner = useEventImage();

  useEffect(() => {
    const request = new AbortController();
    apiRequest(`/api/events/${id}/landing-page`, { signal: request.signal })
      .then(({ event, landingPage, formFields, ticketSummary }) => {
        setState({ status: 'ready', event, formFields: formFields ?? [], ticketSummary: ticketSummary ?? null });
        setPage(landingPage);
      })
      .catch((error) => {
        if (request.signal.aborted) return;
        if (error.status === 401) onUnauthorized();
        else setState({ status: 'error', message: error.message });
      });
    return () => request.abort();
  }, [id, attempt, onUnauthorized]);

  if (state.status === 'loading') {
    return (
      <main className="dashboard-container builder-page">
        <p className="event-placeholder" role="status">Loading landing page builder…</p>
      </main>
    );
  }

  if (state.status === 'error') {
    return (
      <main className="dashboard-container builder-page">
        <Link className="text-link text-sm" to="/dashboard">Back to dashboard</Link>
        <div className="event-placeholder mt-4">
          <p role="alert">{state.message}</p>
          <button
            type="button"
            className="quiet-button mt-3"
            onClick={() => {
              setState({ status: 'loading' });
              setAttempt((current) => current + 1);
            }}
          >
            Try again
          </button>
        </div>
      </main>
    );
  }

  const { event, formFields, ticketSummary } = state;

  async function updateEventStatus(nextStatus) {
    if (statusPending) return;
    setStatusPending(true);
    setSaveNotice('');
    setSaveError('');
    try {
      const { event: updated } = await apiRequest(`/api/events/${event.id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus }),
      });
      setState((current) => ({ ...current, event: updated }));
      setSaveNotice(
        nextStatus === 'published'
          ? `Event published at /event/${updated.slug}`
          : nextStatus === 'closed'
            ? 'Registrations closed.'
            : 'Event unpublished back to draft.',
      );
    } catch (failure) {
      if (failure.status === 401) {
        onUnauthorized();
        return;
      }
      setSaveError(failure.message);
    } finally {
      setStatusPending(false);
    }
  }

  function updateTheme(patch) {
    setPage((current) => ({ ...current, themeConfig: { ...current.themeConfig, ...patch } }));
  }

  function moveSection(index, direction) {
    const target = index + direction;
    if (target < 0 || target >= page.sections.length) return;
    const next = [...page.sections];
    [next[index], next[target]] = [next[target], next[index]];
    setPage({ ...page, sections: next });
  }

  function updateSection(index, patch) {
    const next = page.sections.map((section, idx) => (idx === index ? { ...section, ...patch } : section));
    setPage({ ...page, sections: next });
  }

  function removeSection(index) {
    setPage({ ...page, sections: page.sections.filter((_, idx) => idx !== index) });
  }

  function addSection(type) {
    const section = createEmptySection(type, event);
    if (!section) return;
    setPage({ ...page, sections: [...page.sections, section] });
  }

  async function saveLandingPage() {
    if (saving) return;
    setSaving(true);
    setSaveNotice('');
    setSaveError('');

    if (customBanner.error) {
      setSaveError(customBanner.error);
      setSaving(false);
      return;
    }

    const payload = new FormData();
    payload.append('payload', JSON.stringify({
      templateId: page.templateId,
      themeConfig: page.themeConfig,
      headline: page.headline,
      subheadline: page.subheadline,
      description: page.description,
      highlights: page.highlights,
      sections: page.sections,
    }));
    if (customBanner.file) payload.append('customBanner', customBanner.file);
    if (removeCustomBanner && !customBanner.file) payload.append('removeCustomBanner', 'true');

    try {
      const { landingPage } = await apiRequest(`/api/events/${event.id}/landing-page`, {
        method: 'PUT',
        body: payload,
      });
      setPage(landingPage);
      setRemoveCustomBanner(false);
      customBanner.select(null);
      setSaveNotice('Landing page saved.');
    } catch (failure) {
      if (failure.status === 401) {
        onUnauthorized();
        return;
      }
      setSaveError(failure.message);
    } finally {
      setSaving(false);
    }
  }

  const activeSectionTypes = new Set(page.sections.map((section) => section.type));
  const missingSections = sectionCatalog.filter((entry) => !activeSectionTypes.has(entry.type));
  const effectiveBannerPreview = customBanner.preview || (!removeCustomBanner ? page.customBannerUrl : null);

  return (
    <main className="dashboard-container builder-page">
      <div className="builder-toolbar">
        <div>
          <Link className="text-link text-sm" to="/dashboard">Back to dashboard</Link>
          <h1 className="display-title text-3xl mt-1">Landing page builder</h1>
          <p className="field-help">Editing: {event.title} (/event/{event.slug})</p>
        </div>

        <div className="builder-toolbar-actions">
          <span className={`event-status event-status-${event.status}`}>{event.status}</span>
          {event.status !== 'draft' && (
            <Link className="quiet-button" to={`/event/${event.slug}`} target="_blank" rel="noreferrer">
              View public page
            </Link>
          )}
          <Link className="quiet-button" to={`/events/${event.id}/tickets`}>
            Tickets
          </Link>
          <Link className="quiet-button" to={`/events/${event.id}/form`}>
            Registration form
          </Link>
          <button type="button" className="quiet-button" onClick={() => setFullPreview(true)}>
            Full-page preview
          </button>
          {event.status === 'draft' ? (
            <button
              type="button"
              className="quiet-button"
              disabled={statusPending}
              onClick={() => updateEventStatus('published')}
            >
              {statusPending ? 'Publishing…' : 'Publish'}
            </button>
          ) : (
            <button
              type="button"
              className="quiet-button"
              disabled={statusPending}
              onClick={() => updateEventStatus('draft')}
            >
              {statusPending ? 'Updating…' : 'Unpublish'}
            </button>
          )}
          <button type="button" className="primary-button" onClick={saveLandingPage} disabled={saving}>
            {saving ? 'Saving…' : 'Save landing page'}
          </button>
        </div>
      </div>

      {saveNotice && <p className="event-notice" role="status">{saveNotice}</p>}
      {saveError && <p className="form-alert mb-4" role="alert">{saveError}</p>}

      <div className="auth-switch builder-mobile-switch" role="tablist" aria-label="Builder view">
        <button
          type="button"
          className={mobilePane === 'editor' ? 'builder-tab builder-tab-active' : 'builder-tab'}
          onClick={() => setMobilePane('editor')}
        >
          Editor
        </button>
        <button
          type="button"
          className={mobilePane === 'preview' ? 'builder-tab builder-tab-active' : 'builder-tab'}
          onClick={() => setMobilePane('preview')}
        >
          Live preview
        </button>
      </div>

      <div className="builder-grid">
        <section
          className={mobilePane === 'preview' ? 'builder-controls builder-pane-hidden' : 'builder-controls'}
          aria-label="Landing page editor controls"
        >
          <div className="builder-tabs" role="tablist" aria-label="Editor sections">
            {['content', 'sections', 'appearance'].map((key) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={tab === key}
                className={tab === key ? 'builder-tab builder-tab-active' : 'builder-tab'}
                onClick={() => setTab(key)}
              >
                {key.charAt(0).toUpperCase() + key.slice(1)}
              </button>
            ))}
          </div>

          {tab === 'content' && (
            <div className="builder-panel">
              <div>
                <label className="field-label" htmlFor="lp-headline">Page headline</label>
                <input
                  id="lp-headline"
                  className="field-control form-input"
                  maxLength={160}
                  value={page.headline}
                  onChange={(change) => setPage({ ...page, headline: change.target.value })}
                />
              </div>

              <div>
                <label className="field-label" htmlFor="lp-subheadline">Subheadline</label>
                <input
                  id="lp-subheadline"
                  className="field-control form-input"
                  maxLength={240}
                  value={page.subheadline}
                  onChange={(change) => setPage({ ...page, subheadline: change.target.value })}
                />
              </div>

              <div>
                <label className="field-label" htmlFor="lp-description">Hero description</label>
                <textarea
                  id="lp-description"
                  className="field-control form-input"
                  rows={4}
                  maxLength={4000}
                  value={page.description}
                  onChange={(change) => setPage({ ...page, description: change.target.value })}
                />
              </div>

              <div>
                <span className="field-label">Event highlights</span>
                <div className="grid gap-2 mt-2">
                  {page.highlights.map((item, index) => (
                    <div className="flex gap-2 items-center" key={index}>
                      <input
                        className="form-input"
                        maxLength={200}
                        value={item}
                        onChange={(change) => {
                          const next = page.highlights.map((h, idx) => (idx === index ? change.target.value : h));
                          setPage({ ...page, highlights: next });
                        }}
                      />
                      <button
                        type="button"
                        className="builder-mini-btn"
                        onClick={() => setPage({
                          ...page,
                          highlights: page.highlights.filter((_, idx) => idx !== index),
                        })}
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                  <button
                    type="button"
                    className="builder-mini-btn justify-self-start"
                    onClick={() => setPage({ ...page, highlights: [...page.highlights, ''] })}
                  >
                    + Add highlight
                  </button>
                </div>
              </div>

              <div>
                <label className="field-label" htmlFor="lp-custom-banner">
                  Custom hero banner
                  <span className="field-optional">Optional</span>
                </label>
                <input
                  id="lp-custom-banner"
                  className="field-control form-input"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(change) => {
                    setRemoveCustomBanner(false);
                    customBanner.select(change.target.files[0]);
                  }}
                />
                {page.customBannerUrl && !customBanner.file && (
                  <div className="event-file-selection">
                    <span>{removeCustomBanner ? 'Custom banner will be removed on save.' : 'Custom banner active.'}</span>
                    <button
                      type="button"
                      className="text-link"
                      onClick={() => setRemoveCustomBanner((current) => !current)}
                    >
                      {removeCustomBanner ? 'Keep custom banner' : 'Use event default banner'}
                    </button>
                  </div>
                )}
                <p className={`field-help${customBanner.error ? ' field-error' : ''}`}>
                  {customBanner.error || 'Overrides the event banner on the landing page (JPG, PNG, WebP up to 2 MB).'}
                </p>
              </div>
            </div>
          )}

          {tab === 'sections' && (
            <div className="builder-panel">
              {missingSections.length > 0 && (
                <div className="builder-section-card">
                  <span className="field-label">Add section</span>
                  <div className="builder-section-actions">
                    {missingSections.map((entry) => (
                      <button
                        key={entry.type}
                        type="button"
                        className="builder-mini-btn"
                        onClick={() => addSection(entry.type)}
                      >
                        + {entry.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {page.sections.map((section, index) => (
                <div
                  className={dragIndex === index ? 'builder-section-card ring-2 ring-indigo-500' : 'builder-section-card'}
                  key={section.id}
                  draggable
                  onDragStart={() => setDragIndex(index)}
                  onDragOver={(dragEvent) => dragEvent.preventDefault()}
                  onDrop={() => {
                    if (dragIndex === null || dragIndex === index) return;
                    const next = [...page.sections];
                    const [moved] = next.splice(dragIndex, 1);
                    next.splice(index, 0, moved);
                    setPage({ ...page, sections: next });
                    setDragIndex(null);
                  }}
                  onDragEnd={() => setDragIndex(null)}
                >
                  <div className="builder-section-header">
                    <strong className="cursor-grab" title="Drag to reorder">
                      ⋮⋮ {sectionCatalog.find((entry) => entry.type === section.type)?.label ?? section.title}
                    </strong>
                    <div className="builder-section-actions">
                      <button
                        type="button"
                        className="builder-mini-btn"
                        disabled={index === 0}
                        onClick={() => moveSection(index, -1)}
                        aria-label={`Move ${section.title} up`}
                      >
                        Up
                      </button>
                      <button
                        type="button"
                        className="builder-mini-btn"
                        disabled={index === page.sections.length - 1}
                        onClick={() => moveSection(index, 1)}
                        aria-label={`Move ${section.title} down`}
                      >
                        Down
                      </button>
                      <button
                        type="button"
                        className="builder-mini-btn"
                        onClick={() => updateSection(index, { enabled: !section.enabled })}
                      >
                        {section.enabled ? 'Hide' : 'Show'}
                      </button>
                      <button
                        type="button"
                        className="builder-mini-btn"
                        onClick={() => removeSection(index)}
                      >
                        Remove
                      </button>
                    </div>
                  </div>

                  <input
                    className="form-input"
                    maxLength={120}
                    aria-label={`${section.title} heading`}
                    value={section.title}
                    onChange={(change) => updateSection(index, { title: change.target.value })}
                  />

                  <SectionItemsEditor
                    section={section}
                    onUpdateData={(data) => updateSection(index, { data })}
                  />
                </div>
              ))}
            </div>
          )}

          {tab === 'appearance' && (
            <div className="builder-panel">
              <div>
                <label className="field-label" htmlFor="lp-template">Page template</label>
                <select
                  id="lp-template"
                  className="field-control form-input"
                  value={page.templateId || 'editorial'}
                  onChange={(change) => setPage({ ...page, templateId: change.target.value })}
                >
                  <option value="editorial">Editorial Classic (Full-width stacked)</option>
                  <option value="modern_split">Modern Split (Two-column sticky form)</option>
                </select>
              </div>

              <div>
                <span className="field-label">Color presets</span>
                <div className="builder-preset-row mt-2">
                  {colorPresets.map((preset) => (
                    <button
                      key={preset.name}
                      type="button"
                      className="builder-mini-btn"
                      onClick={() => updateTheme({
                        primaryColor: preset.primaryColor,
                        accentColor: preset.accentColor,
                        backgroundColor: preset.backgroundColor,
                      })}
                    >
                      {preset.name}
                    </button>
                  ))}
                </div>
              </div>

              <div className="builder-color-row">
                <div>
                  <label className="field-label" htmlFor="lp-primary">Primary</label>
                  <input
                    id="lp-primary"
                    type="color"
                    className="field-control form-input p-1"
                    value={page.themeConfig.primaryColor}
                    onChange={(change) => updateTheme({ primaryColor: change.target.value })}
                  />
                </div>
                <div>
                  <label className="field-label" htmlFor="lp-accent">Accent</label>
                  <input
                    id="lp-accent"
                    type="color"
                    className="field-control form-input p-1"
                    value={page.themeConfig.accentColor}
                    onChange={(change) => updateTheme({ accentColor: change.target.value })}
                  />
                </div>
                <div>
                  <label className="field-label" htmlFor="lp-bg">Background</label>
                  <input
                    id="lp-bg"
                    type="color"
                    className="field-control form-input p-1"
                    value={page.themeConfig.backgroundColor}
                    onChange={(change) => updateTheme({ backgroundColor: change.target.value })}
                  />
                </div>
              </div>

              <div>
                <label className="field-label" htmlFor="lp-font">Font pairing</label>
                <select
                  id="lp-font"
                  className="field-control form-input"
                  value={page.themeConfig.fontFamily}
                  onChange={(change) => updateTheme({ fontFamily: change.target.value })}
                >
                  <option value="editorial">Editorial (Serif headings + Sans body)</option>
                  <option value="modern">Modern (Clean Sans-serif)</option>
                  <option value="classic">Classic (Serif throughout)</option>
                </select>
              </div>

              <div>
                <label className="field-label" htmlFor="lp-hero-style">Hero layout</label>
                <select
                  id="lp-hero-style"
                  className="field-control form-input"
                  value={page.themeConfig.heroStyle}
                  onChange={(change) => updateTheme({ heroStyle: change.target.value })}
                >
                  <option value="banner">Full banner image</option>
                  <option value="compact">Compact solid header</option>
                </select>
              </div>
            </div>
          )}
        </section>

        <section
          className={mobilePane === 'editor' ? 'builder-preview-frame builder-pane-hidden' : 'builder-preview-frame'}
          aria-label="Live landing page preview"
        >
          <LandingPageRenderer
            event={event}
            landingPage={page}
            formFields={formFields}
            ticketSummary={ticketSummary}
            bannerPreviewUrl={effectiveBannerPreview}
          />
        </section>
      </div>

      {fullPreview && (
        <div className="builder-fullscreen-overlay" role="dialog" aria-modal="true" aria-label="Full-page preview">
          <div className="builder-fullscreen-bar">
            <strong>Full-page preview · /event/{event.slug}</strong>
            <button type="button" className="primary-button" onClick={() => setFullPreview(false)}>
              Exit preview
            </button>
          </div>
          <LandingPageRenderer
            event={event}
            landingPage={page}
            formFields={formFields}
            ticketSummary={ticketSummary}
            bannerPreviewUrl={effectiveBannerPreview}
          />
        </div>
      )}
    </main>
  );
}
