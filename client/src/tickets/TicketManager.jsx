import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { apiRequest } from '../api.js';

const TICKET_PRESETS = [
  { name: 'General', quantity: 100 },
  { name: 'Student Pass', quantity: 50 },
  { name: 'VIP', quantity: 25 },
  { name: 'Early Bird', quantity: 40 },
];

function toDateTimeLocal(iso) {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.valueOf())) return '';
  const offsetMs = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offsetMs).toISOString().slice(0, 16);
}

function fromDateTimeLocal(localValue) {
  if (!localValue) return null;
  const date = new Date(localValue);
  return Number.isNaN(date.valueOf()) ? null : date.toISOString();
}

function computeLiveStatus(categories, maxRegistrations, registrationStart, registrationEnd, eventStatus) {
  const sumQuantities = categories.reduce((sum, item) => sum + Math.max(0, Number(item.quantity) || 0), 0);
  const parsedMax = maxRegistrations ? Number(maxRegistrations) : null;
  const effectiveCapacity = parsedMax && parsedMax > 0 ? Math.min(sumQuantities, parsedMax) : sumQuantities;
  const now = new Date();

  let stateLabel = 'Open for registrations';
  let stateBadge = 'published';

  if (eventStatus === 'cancelled') {
    stateLabel = 'Event cancelled';
    stateBadge = 'cancelled';
  } else if (eventStatus === 'closed') {
    stateLabel = 'Registrations closed';
    stateBadge = 'closed';
  } else if (registrationStart && now < new Date(registrationStart)) {
    stateLabel = 'Scheduled (not started yet)';
    stateBadge = 'draft';
  } else if (registrationEnd && now >= new Date(registrationEnd)) {
    stateLabel = 'Registration window ended';
    stateBadge = 'closed';
  } else if (effectiveCapacity <= 0) {
    stateLabel = 'Sold out';
    stateBadge = 'closed';
  }

  return { sumQuantities, effectiveCapacity, stateLabel, stateBadge };
}

export function TicketManager({ onUnauthorized }) {
  const { id } = useParams();
  const [state, setState] = useState({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const [categories, setCategories] = useState([]);
  const [registrationStart, setRegistrationStart] = useState('');
  const [registrationEnd, setRegistrationEnd] = useState('');
  const [maxRegistrations, setMaxRegistrations] = useState('');
  const [totalBooked, setTotalBooked] = useState(0);
  const [saving, setSaving] = useState(false);
  const [saveNotice, setSaveNotice] = useState('');
  const [saveError, setSaveError] = useState('');

  useEffect(() => {
    const request = new AbortController();
    apiRequest(`/api/events/${id}/tickets`, { signal: request.signal })
      .then((data) => {
        setState({ status: 'ready', event: data.event });
        setCategories(data.categories);
        setRegistrationStart(toDateTimeLocal(data.registrationStart));
        setRegistrationEnd(toDateTimeLocal(data.registrationEnd));
        setMaxRegistrations(data.maxRegistrations ? String(data.maxRegistrations) : '');
        setTotalBooked(data.availability?.totalBooked ?? 0);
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
        <p className="event-placeholder" role="status">Loading ticket settings…</p>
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

  const { event } = state;
  const live = computeLiveStatus(
    categories,
    maxRegistrations,
    fromDateTimeLocal(registrationStart),
    fromDateTimeLocal(registrationEnd),
    event.status,
  );

  function addPreset(preset) {
    setSaveNotice('');
    setCategories((current) => [...current, { name: preset.name, quantity: preset.quantity }]);
  }

  function addCustomCategory() {
    setSaveNotice('');
    setCategories((current) => [...current, { name: `Tier ${current.length + 1}`, quantity: 50 }]);
  }

  function updateCategory(index, patch) {
    setSaveNotice('');
    setCategories((current) => current.map((item, idx) => (idx === index ? { ...item, ...patch } : item)));
  }

  function moveCategory(index, direction) {
    const target = index + direction;
    if (target < 0 || target >= categories.length) return;
    setSaveNotice('');
    const next = [...categories];
    [next[index], next[target]] = [next[target], next[index]];
    setCategories(next);
  }

  function removeCategory(index) {
    setSaveNotice('');
    setCategories((current) => current.filter((_, idx) => idx !== index));
  }

  async function saveTickets() {
    if (saving) return;
    setSaving(true);
    setSaveNotice('');
    setSaveError('');

    try {
      const payload = {
        categories: categories.map((item) => ({
          id: item.id,
          name: item.name,
          quantity: Number(item.quantity),
        })),
        maxRegistrations: maxRegistrations ? Number(maxRegistrations) : null,
        registrationStart: fromDateTimeLocal(registrationStart),
        registrationEnd: fromDateTimeLocal(registrationEnd),
      };

      const data = await apiRequest(`/api/events/${event.id}/tickets`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      setCategories(data.categories);
      setRegistrationStart(toDateTimeLocal(data.registrationStart));
      setRegistrationEnd(toDateTimeLocal(data.registrationEnd));
      setMaxRegistrations(data.maxRegistrations ? String(data.maxRegistrations) : '');
      setSaveNotice('Ticket categories and capacity settings saved.');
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

  return (
    <main className="dashboard-container builder-page">
      <div className="builder-toolbar">
        <div>
          <Link className="text-link text-sm" to="/dashboard">Back to dashboard</Link>
          <h1 className="display-title text-3xl mt-1">Ticket categories & capacity</h1>
          <p className="field-help">
            {event.title} ·{' '}
            <Link className="text-link" to={`/events/${event.id}/builder`}>Landing page</Link> ·{' '}
            <Link className="text-link" to={`/events/${event.id}/form`}>Registration form</Link>
          </p>
        </div>

        <div className="builder-toolbar-actions">
          <button type="button" className="quiet-button" onClick={addCustomCategory}>
            + Add ticket category
          </button>
          <button type="button" className="primary-button" onClick={saveTickets} disabled={saving}>
            {saving ? 'Saving…' : 'Save ticket settings'}
          </button>
        </div>
      </div>

      {saveNotice && <p className="event-notice" role="status">{saveNotice}</p>}
      {saveError && <p className="form-alert mb-4" role="alert">{saveError}</p>}

      <div className="builder-grid">
        <section className="builder-controls" aria-label="Ticket configuration">
          <div className="builder-panel">
            <div className="builder-section-card">
              <strong className="text-sm">Registration window & overall limit</strong>
              <div className="event-field-row">
                <div>
                  <label className="field-label" htmlFor="reg-start">
                    Registration opens <span className="field-optional">Optional</span>
                  </label>
                  <input
                    id="reg-start"
                    type="datetime-local"
                    className="field-control form-input"
                    value={registrationStart}
                    onChange={(change) => {
                      setSaveNotice('');
                      setRegistrationStart(change.target.value);
                    }}
                  />
                </div>
                <div>
                  <label className="field-label" htmlFor="reg-end">
                    Registration closes <span className="field-optional">Optional</span>
                  </label>
                  <input
                    id="reg-end"
                    type="datetime-local"
                    className="field-control form-input"
                    value={registrationEnd}
                    onChange={(change) => {
                      setSaveNotice('');
                      setRegistrationEnd(change.target.value);
                    }}
                  />
                </div>
              </div>

              <div>
                <label className="field-label" htmlFor="max-reg">
                  Overall maximum registrations <span className="field-optional">Optional</span>
                </label>
                <input
                  id="max-reg"
                  type="number"
                  min={1}
                  max={1000000}
                  placeholder="Leave blank to use sum of ticket quantities"
                  className="field-control form-input"
                  value={maxRegistrations}
                  onChange={(change) => {
                    setSaveNotice('');
                    setMaxRegistrations(change.target.value);
                  }}
                />
              </div>
            </div>

            <div className="builder-section-card">
              <span className="field-label">Quick-add free ticket presets</span>
              <div className="builder-section-actions">
                {TICKET_PRESETS.map((preset) => (
                  <button
                    key={preset.name}
                    type="button"
                    className="builder-mini-btn"
                    onClick={() => addPreset(preset)}
                  >
                    + {preset.name}
                  </button>
                ))}
              </div>
            </div>

            {categories.length === 0 ? (
              <p className="event-placeholder">Add at least one free ticket category.</p>
            ) : (
              categories.map((category, index) => (
                <div className="builder-section-card" key={`${category.id ?? 'new'}-${index}`}>
                  <div className="builder-section-header">
                    <strong>#{index + 1} · {category.name || 'Ticket tier'} (Free)</strong>
                    <div className="builder-section-actions">
                      <button
                        type="button"
                        className="builder-mini-btn"
                        disabled={index === 0}
                        onClick={() => moveCategory(index, -1)}
                      >
                        Up
                      </button>
                      <button
                        type="button"
                        className="builder-mini-btn"
                        disabled={index === categories.length - 1}
                        onClick={() => moveCategory(index, 1)}
                      >
                        Down
                      </button>
                      <button
                        type="button"
                        className="builder-mini-btn"
                        onClick={() => removeCategory(index)}
                      >
                        Remove
                      </button>
                    </div>
                  </div>

                  <div className="event-field-row">
                    <div>
                      <label className="field-label" htmlFor={`ticket-name-${index}`}>Category name</label>
                      <input
                        id={`ticket-name-${index}`}
                        className="field-control form-input"
                        maxLength={80}
                        value={category.name}
                        onChange={(change) => updateCategory(index, { name: change.target.value })}
                      />
                    </div>
                    <div>
                      <label className="field-label" htmlFor={`ticket-qty-${index}`}>Quantity</label>
                      <input
                        id={`ticket-qty-${index}`}
                        type="number"
                        min={1}
                        max={1000000}
                        className="field-control form-input"
                        value={category.quantity}
                        onChange={(change) => updateCategory(index, { quantity: change.target.value })}
                      />
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        <section className="builder-preview-frame p-5" aria-label="Capacity and registration summary">
          <div className="grid gap-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="dashboard-panel-title text-lg">Live capacity summary</h2>
              <span className={`event-status event-status-${live.stateBadge}`}>{live.stateLabel}</span>
            </div>

            <div className="summary-grid mb-0">
              <article className="summary-card">
                <span className="summary-label">Tier total</span>
                <p className="summary-value">{live.sumQuantities}</p>
              </article>
              <article className="summary-card">
                <span className="summary-label">Effective cap</span>
                <p className="summary-value">{live.effectiveCapacity}</p>
              </article>
              <article className="summary-card">
                <span className="summary-label">Booked</span>
                <p className="summary-value">{totalBooked}</p>
              </article>
            </div>

            <div>
              <h3 className="field-label mb-2">Public ticket availability preview</h3>
              <div className="grid gap-2">
                {categories.map((category, index) => (
                  <div className="builder-item-box flex items-center justify-between" key={index}>
                    <div>
                      <strong className="text-sm">{category.name || 'Unnamed tier'}</strong>
                      <p className="field-help m-0">Free pass</p>
                    </div>
                    <span className="event-status event-status-published">
                      {category.remaining ?? Math.max(0, Number(category.quantity) || 0)} seats left
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
