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
        <div>
          <p className="dashboard-welcome">Welcome back, {organization.name}</p>
          <h1 className="display-title dashboard-title">Overview</h1>
          <p className="dashboard-subtitle">
            Monitor events, build landing pages, and track participant registrations.
          </p>
          <p className="dashboard-org-id-pill">
            <span>Organization ID:</span>
            <code>{organization.id}</code>
          </p>
        </div>
        <Link className="primary-button" to="/events/new">+ Create New Event</Link>
      </div>

      {notice && <p className="event-notice" role="status">{notice}</p>}

      <section className="summary-grid" aria-label="Organization summary" aria-busy={result.status === 'loading'}>
        <article className="summary-card">
          <div className="summary-card-top">
            <span className="summary-label">Total events created</span>
            <span className="summary-icon" aria-hidden="true">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="4" width="18" height="18" rx="2" />
                <path d="M16 2v4M8 2v4M3 10h18" />
              </svg>
            </span>
          </div>
          <p className="summary-value">{stats ? stats.totalEvents : '—'}</p>
          <p className="summary-hint">All drafts, published, and past events</p>
        </article>

        <article className="summary-card">
          <div className="summary-card-top">
            <span className="summary-label">Total active events</span>
            <span className="summary-icon summary-icon-green" aria-hidden="true">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                <polyline points="22 4 12 14.01 9 11.01" />
              </svg>
            </span>
          </div>
          <p className="summary-value">{stats ? stats.activeEvents : '—'}</p>
          <p className="summary-hint">Published and open to visitors</p>
        </article>

        <article className="summary-card">
          <div className="summary-card-top">
            <span className="summary-label">Total registrations</span>
            <span className="summary-icon summary-icon-amber" aria-hidden="true">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                <circle cx="9" cy="7" r="4" />
                <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                <path d="M16 3.13a4 4 0 0 1 0 7.75" />
              </svg>
            </span>
          </div>
          <p className="summary-value">{stats ? stats.totalRegistrations : '—'}</p>
          <p className="summary-hint">Across all organization events</p>
        </article>
      </section>

      <div className="dashboard-main-grid">
        <div className="dashboard-primary-col">
          <EventList result={result} onRetry={retry} />
        </div>

        <aside className="dashboard-side-col" aria-label="Activity and organization details">
          <section className="dashboard-panel" aria-labelledby="registrations-heading">
            <div className="dashboard-panel-header">
              <h2 id="registrations-heading" className="dashboard-panel-title">Recent registrations</h2>
              {result.status === 'ready' && (
                <span className="section-count">{registrations.length}</span>
              )}
            </div>

            {result.status === 'loading' && (
              <p className="event-placeholder-inner" role="status">Loading recent registrations…</p>
            )}
            {result.status === 'error' && (
              <div className="event-placeholder-inner">
                <p role="alert">{result.message}</p>
                <button type="button" className="quiet-button mt-3" onClick={retry}>Try again</button>
              </div>
            )}
            {result.status === 'ready' && (registrations.length ? (
              <ul className="event-list-flush">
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
              <p className="event-placeholder-inner">
                No registrations yet. Once participants sign up for your published events, recent activity will appear here.
              </p>
            ))}
          </section>

          <section className="profile-card" aria-labelledby="organization-name">
            <div className="profile-compact-header">
              {organization.logoUrl ? (
                <img className="profile-logo" src={organization.logoUrl} alt="" />
              ) : (
                <span className="profile-logo" aria-hidden="true">
                  {Array.from(organization.name)[0]?.toUpperCase()}
                </span>
              )}
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Organization</p>
                <h2 className="profile-name" id="organization-name">{organization.name}</h2>
              </div>
            </div>
            <div className="profile-details">
              <p className="profile-description">{organization.description}</p>
              <dl className="profile-contacts">
                <div>
                  <dt>Email</dt>
                  <dd>{organization.email}</dd>
                </div>
                <div>
                  <dt>Phone</dt>
                  <dd>{organization.phone}</dd>
                </div>
              </dl>
            </div>
          </section>
        </aside>
      </div>
    </main>
  );
}
