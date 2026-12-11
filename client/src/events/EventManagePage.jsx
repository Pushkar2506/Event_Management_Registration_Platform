import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { apiRequest } from '../api.js';

const dateTimeFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });
const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeZone: 'UTC' });

function formatResponseValue(value) {
  if (value && typeof value === 'object' && !Array.isArray(value) && value.name) {
    return value.name;
  }
  if (Array.isArray(value)) return value.join(', ') || '—';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (value === null || value === undefined || value === '') return '—';
  return String(value);
}

export function EventManagePage({ onUnauthorized }) {
  const { id } = useParams();
  const navigate = useNavigate();

  const [state, setState] = useState({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [ticketCategory, setTicketCategory] = useState('');
  const [date, setDate] = useState('');
  const [selectedParticipant, setSelectedParticipant] = useState(null);
  const [actionPending, setActionPending] = useState(false);
  const [actionNotice, setActionNotice] = useState('');
  const [actionError, setActionError] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => setSearch(searchInput.trim()), 250);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    const request = new AbortController();
    const params = new URLSearchParams();
    if (search) params.set('search', search);
    if (ticketCategory) params.set('ticketCategory', ticketCategory);
    if (date) params.set('date', date);
    const query = params.toString();

    apiRequest(`/api/events/${id}/manage${query ? `?${query}` : ''}`, { signal: request.signal })
      .then((data) => setState({ status: 'ready', ...data }))
      .catch((error) => {
        if (request.signal.aborted) return;
        if (error.status === 401) onUnauthorized();
        else setState({ status: 'error', message: error.message });
      });

    return () => request.abort();
  }, [id, attempt, search, ticketCategory, date, onUnauthorized]);

  if (state.status === 'loading') {
    return (
      <main className="dashboard-container dashboard-content">
        <p className="event-placeholder" role="status">Loading event management console…</p>
      </main>
    );
  }

  if (state.status === 'error') {
    return (
      <main className="dashboard-container dashboard-content">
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

  const { event, stats, ticketNames = [], fields = [], participants = [] } = state;

  const exportParams = new URLSearchParams();
  if (search) exportParams.set('search', search);
  if (ticketCategory) exportParams.set('ticketCategory', ticketCategory);
  if (date) exportParams.set('date', date);
  const exportQuery = exportParams.toString();
  const exportHref = `/api/events/${event.id}/manage/export.csv${exportQuery ? `?${exportQuery}` : ''}`;

  async function updateStatus(nextStatus) {
    if (actionPending) return;
    if (nextStatus === 'cancelled' && !window.confirm(`Cancel "${event.title}"? Visitors will no longer be able to register.`)) {
      return;
    }
    setActionPending(true);
    setActionNotice('');
    setActionError('');
    try {
      await apiRequest(`/api/events/${event.id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus }),
      });
      setActionNotice(`Event status updated to ${nextStatus}.`);
      setAttempt((current) => current + 1);
    } catch (failure) {
      if (failure.status === 401) {
        onUnauthorized();
        return;
      }
      setActionError(failure.message);
    } finally {
      setActionPending(false);
    }
  }

  async function deleteEvent() {
    if (actionPending) return;
    if (!window.confirm(`Permanently delete "${event.title}" and all its registrations? This cannot be undone.`)) {
      return;
    }
    setActionPending(true);
    setActionError('');
    try {
      await apiRequest(`/api/events/${event.id}`, { method: 'DELETE' });
      navigate('/dashboard', { replace: true, state: { eventNotice: `"${event.title}" was deleted.` } });
    } catch (failure) {
      if (failure.status === 401) {
        onUnauthorized();
        return;
      }
      setActionError(failure.message);
      setActionPending(false);
    }
  }

  return (
    <main className="dashboard-container dashboard-content">
      <div className="mb-3">
        <Link className="text-link text-sm" to="/dashboard">Back to dashboard</Link>
      </div>

      <div className="dashboard-actions">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="display-title dashboard-title">{event.title}</h1>
            <span className={`event-status event-status-${event.status}`}>{event.status}</span>
          </div>
          <p className="dashboard-subtitle mt-1">
            <time dateTime={event.eventDate}>{dateFormat.format(new Date(`${event.eventDate}T00:00:00Z`))}</time>
            {' · '}{event.startTime}–{event.endTime} ({event.timeZone})
            {' · '}{event.mode === 'online' ? 'Online' : event.venue}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {event.status !== 'draft' && (
            <Link className="quiet-button" to={`/event/${event.slug}`} target="_blank" rel="noreferrer">
              Public page
            </Link>
          )}
          {event.status !== 'cancelled' && (
            <Link className="quiet-button" to={`/events/${event.id}/edit`}>Edit details</Link>
          )}
          <Link className="quiet-button" to={`/events/${event.id}/builder`}>Landing page</Link>
          <Link className="quiet-button" to={`/events/${event.id}/form`}>Form</Link>
          <Link className="quiet-button" to={`/events/${event.id}/tickets`}>Tickets</Link>
        </div>
      </div>

      <div className="dashboard-panel p-4 mb-5 flex flex-wrap items-center justify-between gap-3">
        <span className="text-sm font-semibold text-slate-600">Event lifecycle actions</span>
        <div className="flex flex-wrap gap-2">
          {event.status === 'draft' && (
            <button type="button" className="primary-button" disabled={actionPending} onClick={() => updateStatus('published')}>
              Publish event
            </button>
          )}
          {event.status === 'published' && (
            <>
              <button type="button" className="quiet-button" disabled={actionPending} onClick={() => updateStatus('closed')}>
                Close registrations
              </button>
              <button type="button" className="quiet-button" disabled={actionPending} onClick={() => updateStatus('draft')}>
                Unpublish
              </button>
            </>
          )}
          {event.status === 'closed' && (
            <>
              <button type="button" className="primary-button" disabled={actionPending} onClick={() => updateStatus('published')}>
                Reopen registrations
              </button>
              <button type="button" className="quiet-button" disabled={actionPending} onClick={() => updateStatus('draft')}>
                Unpublish
              </button>
            </>
          )}
          {event.status !== 'cancelled' && (
            <button type="button" className="quiet-button" disabled={actionPending} onClick={() => updateStatus('cancelled')}>
              Cancel event
            </button>
          )}
          <button
            type="button"
            className="quiet-button text-red-700"
            disabled={actionPending}
            onClick={deleteEvent}
          >
            Delete event
          </button>
        </div>
      </div>

      {actionNotice && <p className="event-notice" role="status">{actionNotice}</p>}
      {actionError && <p className="form-alert mb-4" role="alert">{actionError}</p>}

      <section className="summary-grid" aria-label="Event registration statistics">
        <article className="summary-card">
          <span className="summary-label">Total registrations</span>
          <p className="summary-value">{stats.totalRegistrations}</p>
          <p className="summary-hint">Confirmed attendees for this event</p>
        </article>
        <article className="summary-card">
          <span className="summary-label">Seats remaining</span>
          <p className="summary-value">{stats.seatsRemaining}</p>
          <p className="summary-hint">Out of {stats.totalCapacity} total capacity</p>
        </article>
        <article className="summary-card">
          <span className="summary-label">Ticket categories</span>
          <p className="summary-value">{stats.categories.length}</p>
          <p className="summary-hint">Active free ticket tiers</p>
        </article>
      </section>

      <section className="dashboard-panel mb-6" aria-labelledby="tier-breakdown-heading">
        <div className="dashboard-panel-header">
          <h2 id="tier-breakdown-heading" className="dashboard-panel-title">Registrations by ticket category</h2>
        </div>
        <div className="p-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {stats.categories.map((category) => (
            <div className="builder-item-box" key={category.id}>
              <div className="flex items-center justify-between gap-2">
                <strong className="text-sm">{category.name}</strong>
                <span className={`event-status ${category.soldOut ? 'event-status-closed' : 'event-status-published'}`}>
                  {category.soldOut ? 'Sold out' : `${category.remaining} left`}
                </span>
              </div>
              <p className="field-help m-0">
                {category.booked} registered of {category.quantity} seats
              </p>
            </div>
          ))}
        </div>
      </section>

      <section className="dashboard-panel mb-6" aria-labelledby="reg-chart-heading">
        <div className="dashboard-panel-header">
          <h2 id="reg-chart-heading" className="dashboard-panel-title">Registrations over time</h2>
        </div>
        {(stats.dailyRegistrations ?? []).length === 0 ? (
          <p className="event-placeholder-inner">No registration trend data yet.</p>
        ) : (
          <div className="p-4 overflow-x-auto">
            {(() => {
              const points = stats.dailyRegistrations;
              const maxCount = Math.max(1, ...points.map((point) => point.count));
              return (
                <div className="flex items-end gap-3 min-h-[11rem] pt-4">
                  {points.map((point) => {
                    const heightPct = Math.max(10, Math.round((point.count / maxCount) * 100));
                    return (
                      <div key={point.date} className="flex flex-col items-center gap-1.5 min-w-[3.5rem]">
                        <span className="text-xs font-bold text-slate-700">{point.count}</span>
                        <div className="w-8 h-28 bg-slate-100 rounded-md flex items-end overflow-hidden border border-slate-200">
                          <div
                            className="w-full bg-indigo-600 rounded-t-sm"
                            style={{ height: `${heightPct}%` }}
                            title={`${point.date}: ${point.count}`}
                          />
                        </div>
                        <span className="text-[11px] text-slate-500 whitespace-nowrap">{point.date.slice(5)}</span>
                      </div>
                    );
                  })}
                </div>
              );
            })()}
          </div>
        )}
      </section>

      <section className="dashboard-panel" aria-labelledby="participants-heading">
        <div className="dashboard-panel-header flex-wrap">
          <div className="section-heading-row">
            <h2 id="participants-heading" className="dashboard-panel-title">Participants</h2>
            <span className="section-count">{participants.length}</span>
          </div>
          <a className="primary-button" href={exportHref} download>
            Export CSV
          </a>
        </div>

        <div className="p-4 border-b border-slate-200 grid gap-3 md:grid-cols-4">
          <input
            type="search"
            className="form-input md:col-span-2"
            aria-label="Search participants"
            placeholder="Search by name, email, phone, or REG ID…"
            value={searchInput}
            onChange={(change) => setSearchInput(change.target.value)}
          />
          <select
            className="form-input"
            aria-label="Filter by ticket category"
            value={ticketCategory}
            onChange={(change) => setTicketCategory(change.target.value)}
          >
            <option value="">All ticket categories</option>
            {ticketNames.map((name) => (
              <option key={name} value={name}>{name}</option>
            ))}
          </select>
          <div className="flex gap-2">
            <input
              type="date"
              className="form-input"
              aria-label="Filter by registration date"
              value={date}
              onChange={(change) => setDate(change.target.value)}
            />
            {(searchInput || ticketCategory || date) && (
              <button
                type="button"
                className="quiet-button shrink-0"
                onClick={() => {
                  setSearchInput('');
                  setSearch('');
                  setTicketCategory('');
                  setDate('');
                }}
              >
                Clear
              </button>
            )}
          </div>
        </div>

        {participants.length === 0 ? (
          <p className="event-placeholder-inner">
            {search || ticketCategory || date
              ? 'No participants match the current search or filters.'
              : 'No participants registered yet.'}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-4 font-semibold">Reg. ID</th>
                  <th className="py-3 px-4 font-semibold">Participant</th>
                  <th className="py-3 px-4 font-semibold">Contact</th>
                  <th className="py-3 px-4 font-semibold">Ticket</th>
                  <th className="py-3 px-4 font-semibold">Registered</th>
                  <th className="py-3 px-4 font-semibold text-right">Details</th>
                </tr>
              </thead>
              <tbody>
                {participants.map((participant) => (
                  <tr key={participant.id} className="border-b border-slate-100 hover:bg-slate-50">
                    <td className="py-3 px-4 font-mono text-xs font-semibold text-indigo-700 whitespace-nowrap">
                      {participant.registrationCode}
                    </td>
                    <td className="py-3 px-4 font-semibold text-slate-900">{participant.participantName}</td>
                    <td className="py-3 px-4 text-slate-600">
                      <div>{participant.participantEmail || '—'}</div>
                      <div className="text-xs text-slate-500">{participant.participantPhone || ''}</div>
                    </td>
                    <td className="py-3 px-4">
                      <span className="event-status">{participant.ticketCategoryName}</span>
                    </td>
                    <td className="py-3 px-4 text-slate-600 whitespace-nowrap">
                      {dateTimeFormat.format(new Date(participant.createdAt))}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        className="quiet-button"
                        onClick={() => setSelectedParticipant(participant)}
                      >
                        View
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {selectedParticipant && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="participant-modal-title"
          onClick={() => setSelectedParticipant(null)}
        >
          <div
            className="w-full max-w-lg rounded-2xl bg-white border border-slate-200 shadow-xl overflow-hidden"
            onClick={(click) => click.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-slate-200 bg-slate-50">
              <div>
                <p className="font-mono text-xs font-semibold text-indigo-700">{selectedParticipant.registrationCode}</p>
                <h3 id="participant-modal-title" className="text-lg font-bold text-slate-900">
                  {selectedParticipant.participantName}
                </h3>
              </div>
              <button type="button" className="quiet-button" onClick={() => setSelectedParticipant(null)}>
                Close
              </button>
            </div>

            <div className="p-5 grid gap-4 max-h-[75vh] overflow-y-auto">
              <div className="flex flex-wrap gap-2 items-center justify-between text-sm">
                <span className="event-status">{selectedParticipant.ticketCategoryName}</span>
                <span className="text-slate-500">
                  {dateTimeFormat.format(new Date(selectedParticipant.createdAt))}
                </span>
              </div>

              <dl className="grid gap-2.5 border-t border-slate-200 pt-3">
                {fields.map((field) => (
                  <div key={field.fieldKey} className="grid gap-0.5 border-b border-slate-100 pb-2 last:border-0">
                    <dt className="text-xs font-semibold uppercase tracking-wider text-slate-500">{field.label}</dt>
                    <dd className="text-sm text-slate-900 m-0 break-words">
                      {formatResponseValue(selectedParticipant.responses?.[field.fieldKey])}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
