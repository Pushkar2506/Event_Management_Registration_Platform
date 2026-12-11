import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { apiRequest } from '../api.js';
import { WorkspaceBrand } from '../WorkspaceBrand.jsx';

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'long', timeZone: 'UTC' });

function formatResponseValue(value) {
  if (Array.isArray(value)) return value.join(', ') || '—';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (value === null || value === undefined || value === '') return '—';
  return String(value);
}

export function ConfirmationPage() {
  const { slug, code } = useParams();
  const navState = useLocation().state;
  const [state, setState] = useState(() => (
    navState?.registration
      ? { status: 'ready', ...navState }
      : { status: 'loading' }
  ));

  useEffect(() => {
    if (navState?.registration?.registrationCode === code) return undefined;
    const request = new AbortController();
    apiRequest(`/api/public/events/${encodeURIComponent(slug)}/registrations/${encodeURIComponent(code)}`, {
      signal: request.signal,
    })
      .then((data) => setState({ status: 'ready', ...data }))
      .catch((error) => {
        if (request.signal.aborted) return;
        setState({ status: 'error', message: error.message });
      });
    return () => request.abort();
  }, [slug, code, navState]);

  if (state.status === 'loading') {
    return (
      <main className="session-screen">
        <div className="session-loader" role="status" aria-live="polite" aria-busy="true">
          <WorkspaceBrand />
          <div className="session-progress" aria-hidden="true">
            <span className="session-progress-bar" />
          </div>
          <p className="session-caption">Loading registration confirmation…</p>
        </div>
      </main>
    );
  }

  if (state.status === 'error') {
    return (
      <main className="session-screen">
        <section className="status-card" aria-labelledby="confirmation-error-heading">
          <WorkspaceBrand />
          <h1 id="confirmation-error-heading" className="display-title text-3xl mt-5">
            Confirmation not found
          </h1>
          <p className="field-help mt-2" role="alert">{state.message}</p>
          <Link className="primary-button mt-5" to={`/event/${slug}`}>Back to event page</Link>
        </section>
      </main>
    );
  }

  const { registration, event, fields = [], emailSent } = state;
  const formattedDate = event.eventDate
    ? dateFormat.format(new Date(`${event.eventDate}T00:00:00Z`))
    : '';

  const responseEntries = fields.length
    ? fields.map((field) => ({
      key: field.fieldKey,
      label: field.label,
      value: formatResponseValue(registration.responses?.[field.fieldKey]),
    }))
    : Object.entries(registration.responses ?? {}).map(([key, value]) => ({
      key,
      label: key.replace(/_/g, ' '),
      value: formatResponseValue(value),
    }));

  return (
    <div className="min-h-svh flex flex-col bg-slate-50">
      <header className="marketing-header">
        <div className="dashboard-container marketing-header-inner">
          <Link to="/" aria-label="EventFlow home">
            <WorkspaceBrand />
          </Link>
          <Link className="quiet-button" to={`/event/${event.slug}`}>Back to event page</Link>
        </div>
      </header>

      <main className="dashboard-container py-8 flex-1">
        <div className="max-w-2xl mx-auto grid gap-5">
          <section className="dashboard-panel p-6" aria-labelledby="confirmation-heading">
            <span className="event-status event-status-published">Confirmed</span>
            <h1 id="confirmation-heading" className="display-title text-3xl mt-3">
              You’re registered for {event.title}
            </h1>
            <p className="field-help mt-2">
              {emailSent === true && registration.participantEmail
                ? `A confirmation email has been sent to ${registration.participantEmail}.`
                : 'Save your Registration ID below for event check-in.'}
            </p>

            <div className="mt-5 p-4 rounded-xl bg-indigo-50 border border-indigo-200 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-indigo-700">Registration ID</p>
                <p className="text-2xl font-bold font-mono text-slate-900 mt-0.5">{registration.registrationCode}</p>
              </div>
              <div className="sm:text-right">
                <p className="text-xs font-semibold uppercase tracking-wider text-indigo-700">Ticket Category</p>
                <p className="text-sm font-bold text-slate-900 mt-0.5">{registration.ticketCategoryName} · Free</p>
              </div>
            </div>
          </section>

          <section className="dashboard-panel p-6" aria-labelledby="event-summary-heading">
            <h2 id="event-summary-heading" className="dashboard-panel-title text-base mb-4">Event summary</h2>
            <dl className="profile-contacts mt-0 pt-0 border-0">
              <div>
                <dt>Date & Time</dt>
                <dd>{formattedDate} · {event.startTime}–{event.endTime} ({event.timeZone})</dd>
              </div>
              <div>
                <dt>{event.mode === 'online' ? 'Online Access' : 'Venue'}</dt>
                <dd>{event.mode === 'online' ? (event.meetingUrl || 'Online Event') : event.venue}</dd>
              </div>
              <div>
                <dt>Organizer</dt>
                <dd>{event.organizerName}</dd>
              </div>
              <div>
                <dt>Contact</dt>
                <dd>{event.contactEmail} · {event.contactPhone}</dd>
              </div>
            </dl>
          </section>

          <section className="dashboard-panel p-6" aria-labelledby="submitted-details-heading">
            <h2 id="submitted-details-heading" className="dashboard-panel-title text-base mb-4">Submitted details</h2>
            <dl className="grid gap-3">
              {responseEntries.map((entry) => (
                <div key={entry.key} className="flex flex-wrap justify-between gap-2 border-b border-slate-100 pb-2 last:border-0 last:pb-0">
                  <dt className="text-sm font-semibold text-slate-600">{entry.label}</dt>
                  <dd className="text-sm text-slate-900 m-0">{entry.value}</dd>
                </div>
              ))}
            </dl>
          </section>

          <div className="flex flex-wrap gap-3 justify-end">
            <button type="button" className="quiet-button" onClick={() => window.print()}>
              Print confirmation
            </button>
            <Link className="primary-button" to={`/event/${event.slug}`}>
              Return to event page
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
