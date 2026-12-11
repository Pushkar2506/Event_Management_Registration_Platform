import { useState } from 'react';
import { Link } from 'react-router-dom';
import { apiRequest } from '../api.js';

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeZone: 'UTC' });

function isPastEvent(event, now) {
  let currentDate;
  let currentTime;
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: event.timeZone || 'UTC',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(now);
    const byType = Object.fromEntries(parts.map((part) => [part.type, part.value]));
    currentDate = `${byType.year}-${byType.month}-${byType.day}`;
    currentTime = `${byType.hour === '24' ? '00' : byType.hour}:${byType.minute}`;
  } catch {
    const iso = now.toISOString();
    currentDate = iso.slice(0, 10);
    currentTime = iso.slice(11, 16);
  }

  return event.eventDate < currentDate
    || (event.eventDate === currentDate && event.endTime <= currentTime);
}

function EventGroup({ headingId, title, events, emptyMessage, updatingId, onChangeStatus }) {
  return (
    <section className="dashboard-panel" aria-labelledby={headingId}>
      <div className="dashboard-panel-header">
        <div className="section-heading-row">
          <h2 id={headingId} className="dashboard-panel-title">{title}</h2>
          <span className="section-count">{events.length}</span>
        </div>
      </div>
      {events.length ? (
        <ul className="event-list-flush">
          {events.map((event) => {
            const busy = updatingId === event.id;
            return (
              <li className="event-list-item" key={event.id}>
                <div className="min-w-0">
                  <div className="event-list-title">
                    <h3>{event.title}</h3>
                    <span className={`event-status event-status-${event.status}`}>{event.status}</span>
                  </div>
                  <p className="field-help">
                    <time dateTime={event.eventDate}>{dateFormat.format(new Date(`${event.eventDate}T00:00:00Z`))}</time>
                    {' · '}{event.startTime}–{event.endTime}
                    {' · '}{event.category}
                    {' · '}{event.mode === 'online' ? 'Online' : 'In person'}
                  </p>
                </div>
                <div className="event-item-actions">
                  <Link className="quiet-button" to={`/events/${event.id}/manage`} aria-label={`Manage event: ${event.title}`}>
                    Manage
                  </Link>
                  <Link className="quiet-button" to={`/events/${event.id}/builder`} aria-label={`Landing page builder: ${event.title}`}>
                    Landing page
                  </Link>
                  <Link className="quiet-button" to={`/events/${event.id}/form`} aria-label={`Registration form builder: ${event.title}`}>
                    Form
                  </Link>
                  <Link className="quiet-button" to={`/events/${event.id}/tickets`} aria-label={`Ticket categories and capacity: ${event.title}`}>
                    Tickets
                  </Link>
                  {event.status === 'draft' && (
                    <>
                      <Link className="quiet-button" to={`/events/${event.id}/edit`} aria-label={`Edit draft: ${event.title}`}>
                        Edit
                      </Link>
                      <button
                        type="button"
                        className="primary-button"
                        disabled={busy}
                        onClick={() => onChangeStatus(event.id, 'published')}
                      >
                        {busy ? 'Publishing…' : 'Publish'}
                      </button>
                    </>
                  )}
                  {event.status === 'published' && (
                    <>
                      <Link className="quiet-button" to={`/event/${event.slug}`} target="_blank" rel="noreferrer">
                        Public link
                      </Link>
                      <button
                        type="button"
                        className="quiet-button"
                        disabled={busy}
                        onClick={() => onChangeStatus(event.id, 'closed')}
                      >
                        Close reg.
                      </button>
                      <button
                        type="button"
                        className="quiet-button"
                        disabled={busy}
                        onClick={() => onChangeStatus(event.id, 'draft')}
                      >
                        Unpublish
                      </button>
                    </>
                  )}
                  {event.status === 'closed' && (
                    <>
                      <Link className="quiet-button" to={`/event/${event.slug}`} target="_blank" rel="noreferrer">
                        Public link
                      </Link>
                      <button
                        type="button"
                        className="primary-button"
                        disabled={busy}
                        onClick={() => onChangeStatus(event.id, 'published')}
                      >
                        Reopen
                      </button>
                      <button
                        type="button"
                        className="quiet-button"
                        disabled={busy}
                        onClick={() => onChangeStatus(event.id, 'draft')}
                      >
                        Unpublish
                      </button>
                    </>
                  )}
                  {event.status === 'cancelled' && (
                    <Link className="quiet-button" to={`/event/${event.slug}`} target="_blank" rel="noreferrer">
                      Public link
                    </Link>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="event-placeholder-inner">{emptyMessage}</p>
      )}
    </section>
  );
}

export function EventList({ result, onRetry, onUnauthorized, onStatusChanged }) {
  const [updatingId, setUpdatingId] = useState(null);
  const [statusError, setStatusError] = useState('');

  async function handleStatusChange(eventId, status) {
    if (updatingId) return;
    setUpdatingId(eventId);
    setStatusError('');
    try {
      await apiRequest(`/api/events/${eventId}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      onStatusChanged?.();
    } catch (failure) {
      if (failure.status === 401) {
        onUnauthorized?.();
        return;
      }
      setStatusError(failure.message);
    } finally {
      setUpdatingId(null);
    }
  }
  if (result.status === 'loading') {
    return (
      <section className="dashboard-panel" aria-labelledby="events-loading-heading">
        <div className="dashboard-panel-header">
          <h2 id="events-loading-heading" className="dashboard-panel-title">Events</h2>
        </div>
        <p className="event-placeholder-inner" role="status">Loading events…</p>
      </section>
    );
  }

  if (result.status === 'error') {
    return (
      <section className="dashboard-panel" aria-labelledby="events-error-heading">
        <div className="dashboard-panel-header">
          <h2 id="events-error-heading" className="dashboard-panel-title">Events</h2>
        </div>
        <div className="event-placeholder-inner">
          <p role="alert">{result.message}</p>
          <button type="button" className="quiet-button mt-3" onClick={onRetry}>Try again</button>
        </div>
      </section>
    );
  }

  const now = new Date();
  const upcoming = [];
  const past = [];

  for (const event of result.events) {
    if (isPastEvent(event, now)) past.push(event);
    else upcoming.push(event);
  }

  past.reverse();

  return (
    <div className="grid gap-5">
      {statusError && <p className="form-alert" role="alert">{statusError}</p>}
      <EventGroup
        headingId="upcoming-events-heading"
        title="Upcoming events"
        events={upcoming}
        emptyMessage="No upcoming events yet. Click + Create New Event to get started."
        updatingId={updatingId}
        onChangeStatus={handleStatusChange}
      />
      <EventGroup
        headingId="past-events-heading"
        title="Past events"
        events={past}
        emptyMessage="No past events yet."
        updatingId={updatingId}
        onChangeStatus={handleStatusChange}
      />
    </div>
  );
}
