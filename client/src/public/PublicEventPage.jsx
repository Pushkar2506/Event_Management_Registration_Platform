import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { apiRequest } from '../api.js';
import { DynamicRegistrationForm } from '../forms/DynamicRegistrationForm.jsx';
import { LandingPageRenderer } from '../landingPages/LandingPageRenderer.jsx';
import { WorkspaceBrand } from '../WorkspaceBrand.jsx';

export function PublicEventPage() {
  const { slug } = useParams();
  const [state, setState] = useState({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const [submitNotice, setSubmitNotice] = useState('');

  useEffect(() => {
    const request = new AbortController();
    apiRequest(`/api/public/events/${encodeURIComponent(slug)}`, { signal: request.signal })
      .then((data) => setState({ status: 'ready', ...data }))
      .catch((error) => {
        if (request.signal.aborted) return;
        setState({
          status: error.status === 404 ? 'not_found' : 'error',
          message: error.message,
        });
      });
    return () => request.abort();
  }, [slug, attempt]);

  if (state.status === 'loading') {
    return (
      <main className="session-screen">
        <div className="session-loader" role="status" aria-live="polite" aria-busy="true">
          <WorkspaceBrand />
          <div className="session-progress" aria-hidden="true">
            <span className="session-progress-bar" />
          </div>
          <p className="session-caption">Loading event page…</p>
        </div>
      </main>
    );
  }

  if (state.status === 'not_found') {
    return (
      <main className="session-screen">
        <section className="status-card" aria-labelledby="public-not-found-heading">
          <WorkspaceBrand />
          <h1 id="public-not-found-heading" className="display-title text-3xl mt-5">
            Event not available
          </h1>
          <p className="field-help mt-2">
            This event does not exist or has not been published by the organizer yet.
          </p>
          <Link className="primary-button mt-5" to="/">Back to home</Link>
        </section>
      </main>
    );
  }

  if (state.status === 'error') {
    return (
      <main className="session-screen">
        <section className="status-card" aria-labelledby="public-error-heading">
          <WorkspaceBrand />
          <h1 id="public-error-heading" className="display-title text-3xl mt-5">
            Could not load event
          </h1>
          <p className="field-help mt-2" role="alert">{state.message}</p>
          <button
            type="button"
            className="primary-button mt-5"
            onClick={() => {
              setState({ status: 'loading' });
              setAttempt((current) => current + 1);
            }}
          >
            Try again
          </button>
        </section>
      </main>
    );
  }

  const { event, landingPage, formFields, ticketSummary } = state;

  return (
    <div>
      {event.status !== 'published' && (
        <div className="bg-amber-50 border-b border-amber-200 px-4 py-2.5 text-center text-sm font-medium text-amber-900" role="status">
          {event.status === 'cancelled'
            ? 'This event has been cancelled by the organizer.'
            : 'Registrations for this event are currently closed.'}
        </div>
      )}

      <LandingPageRenderer
        event={event}
        landingPage={landingPage}
        formFields={formFields}
        ticketSummary={ticketSummary}
      >
        {submitNotice && <p className="event-notice mb-4" role="status">{submitNotice}</p>}
        <DynamicRegistrationForm
          fields={formFields}
          ticketSummary={ticketSummary}
          onSubmit={() => setSubmitNotice('Registration form validated! Live submission and confirmation emails are coming in Phase 8.')}
        />
      </LandingPageRenderer>

      <footer className="marketing-footer">
        <div className="dashboard-container marketing-footer-inner">
          <Link to="/" aria-label="EventFlow home">
            <WorkspaceBrand />
          </Link>
          <p className="field-help m-0">Hosted by {event.organizerName}</p>
        </div>
      </footer>
    </div>
  );
}
