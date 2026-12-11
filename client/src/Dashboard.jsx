import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { apiRequest } from './api.js';
import { EventList } from './events/EventList.jsx';

const dateTimeFormat = new Intl.DateTimeFormat(undefined, {
  dateStyle: 'medium',
  timeStyle: 'short',
});

export function Dashboard({ organization, onUnauthorized }) {
  const notice = useLocation().state?.eventNotice;
  const [result, setResult] = useState({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const request = new AbortController();
    apiRequest('/api/dashboard', { signal: request.signal })
      .then((data) => setResult({ status: 'ready', ...data }))
      .catch((error) => {
        if (request.signal.aborted) return;
        if (error.status === 401) onUnauthorized();
        else setResult({ status: 'error', message: error.message });
      });
    return () => request.abort();
  }, [attempt, onUnauthorized]);

  function retry() {
    setResult({ status: 'loading' });
    setAttempt((current) => current + 1);
  }

  const stats = result.status === 'ready' ? result.stats : null;
  const registrations = result.status === 'ready' ? result.recentRegistrations : [];

  return (
    <main className="dashboard-container dashboard-content">
      <div className="dashboard-actions">
        <h1 className="display-title dashboard-title">Organization dashboard</h1>
        <Link className="primary-button" to="/events/new">Create New Event</Link>
      </div>

      {notice && <p className="event-notice" role="status">{notice}</p>}

      <section className="summary-grid" aria-label="Organization summary" aria-busy={result.status === 'loading'}>
        <article className="summary-card">
          <p className="summary-label">Total events created</p>
          <p className="summary-value">{stats ? stats.totalEvents : '—'}</p>
          <p className="summary-hint">All drafts, published, and past events</p>
        </article>
        <article className="summary-card">
          <p className="summary-label">Total active events</p>
          <p className="summary-value">{stats ? stats.activeEvents : '—'}</p>
          <p className="summary-hint">Currently published events</p>
        </article>
        <article className="summary-card">
          <p className="summary-label">Total registrations</p>
          <p className="summary-value">{stats ? stats.totalRegistrations : '—'}</p>
          <p className="summary-hint">Across all organization events</p>
        </article>
      </section>

      <section className="profile-card" aria-labelledby="organization-name">
        <div className="profile-banner">
          {organization.logoUrl ? (
            <img className="profile-logo" src={organization.logoUrl} alt="" />
          ) : (
            <span className="profile-logo" aria-hidden="true">
              {Array.from(organization.name)[0]?.toUpperCase()}
            </span>
          )}
          <h2 className="display-title profile-name min-w-0" id="organization-name">{organization.name}</h2>
        </div>
        <div className="profile-details">
          <p className="profile-description">{organization.description}</p>
          <dl className="profile-contacts">
            <div>
              <dt>Email address</dt>
              <dd>{organization.email}</dd>
            </div>
            <div>
              <dt>Phone number</dt>
              <dd>{organization.phone}</dd>
            </div>
          </dl>
        </div>
      </section>

      <EventList result={result} onRetry={retry} />

      <section className="event-section" aria-labelledby="registrations-heading">
        <div className="section-heading-row">
          <h2 id="registrations-heading" className="display-title text-3xl">Recent registrations</h2>
          {result.status === 'ready' && (
            <span className="section-count">{registrations.length}</span>
          )}
        </div>

        {result.status === 'loading' && (
          <p className="event-placeholder" role="status">Loading recent registrations…</p>
        )}
        {result.status === 'error' && (
          <div className="event-placeholder">
            <p role="alert">{result.message}</p>
            <button type="button" className="quiet-button mt-3" onClick={retry}>Try again</button>
          </div>
        )}
        {result.status === 'ready' && (registrations.length ? (
          <ul className="event-list">
            {registrations.map((registration) => (
              <li className="event-list-item" key={registration.id}>
                <div className="min-w-0">
                  <div className="event-list-title">
                    <h3>{registration.participantName}</h3>
                    <span className="event-status">{registration.ticketCategory}</span>
                  </div>
                  <p className="field-help">
                    {registration.participantEmail} · {registration.eventTitle} · {registration.registrationCode}
                  </p>
                </div>
                <time className="field-help" dateTime={registration.createdAt}>
                  {dateTimeFormat.format(new Date(registration.createdAt))}
                </time>
              </li>
            ))}
          </ul>
        ) : (
          <p className="event-placeholder">
            No registrations yet. Once participants register for your published events, recent sign-ups will appear here.
          </p>
        ))}
      </section>
    </main>
  );
}
