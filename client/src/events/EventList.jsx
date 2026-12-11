import { Link } from 'react-router-dom';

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

function EventGroup({ headingId, title, events, emptyMessage }) {
  return (
    <section className="event-section" aria-labelledby={headingId}>
      <div className="section-heading-row">
        <h2 id={headingId} className="display-title text-3xl">{title}</h2>
        <span className="section-count">{events.length}</span>
      </div>
      {events.length ? (
        <ul className="event-list">
          {events.map((event) => (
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
                <Link className="quiet-button" to={`/events/${event.id}/builder`} aria-label={`Landing page builder: ${event.title}`}>
                  Landing page
                </Link>
                <Link className="quiet-button" to={`/events/${event.id}/form`} aria-label={`Registration form builder: ${event.title}`}>
                  Registration form
                </Link>
                {event.status === 'draft' && (
                  <Link className="quiet-button" to={`/events/${event.id}/edit`} aria-label={`Edit draft: ${event.title}`}>
                    Edit draft
                  </Link>
                )}
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="event-placeholder">{emptyMessage}</p>
      )}
    </section>
  );
}

export function EventList({ result, onRetry }) {
  if (result.status === 'loading') {
    return (
      <section className="event-section" aria-labelledby="events-loading-heading">
        <h2 id="events-loading-heading" className="display-title text-3xl">Events</h2>
        <p className="event-placeholder" role="status">Loading events…</p>
      </section>
    );
  }

  if (result.status === 'error') {
    return (
      <section className="event-section" aria-labelledby="events-error-heading">
        <h2 id="events-error-heading" className="display-title text-3xl">Events</h2>
        <div className="event-placeholder">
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
    <>
      <EventGroup
        headingId="upcoming-events-heading"
        title="Upcoming events"
        events={upcoming}
        emptyMessage="No upcoming events yet. Create a new event to get started."
      />
      <EventGroup
        headingId="past-events-heading"
        title="Past events"
        events={past}
        emptyMessage="No past events yet."
      />
    </>
  );
}
