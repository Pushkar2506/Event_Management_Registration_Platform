import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import QRCode from 'qrcode';
import { apiRequest } from '../api.js';
import { WorkspaceBrand } from '../WorkspaceBrand.jsx';

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'long', timeZone: 'UTC' });

function formatResponseValue(value) {
  if (value && typeof value === 'object' && !Array.isArray(value) && value.name) {
    return value.name;
  }
  if (Array.isArray(value)) return value.join(', ') || '—';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (value === null || value === undefined || value === '') return '—';
  return String(value);
}

export function ConfirmationPage() {
  const { slug, code } = useParams();
  const navState = useLocation().state;
  const qrCanvasRef = useRef(null);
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

  useEffect(() => {
    if (state.status !== 'ready' || !qrCanvasRef.current) return;
    const qrPayload = JSON.stringify({
      code: state.registration.registrationCode,
      event: state.event.slug,
      name: state.registration.participantName,
      ticket: state.registration.ticketCategoryName,
    });
    QRCode.toCanvas(qrCanvasRef.current, qrPayload, { width: 156, margin: 1 }).catch(() => { });
  }, [state]);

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

  function downloadTicket() {
    const qrCanvas = qrCanvasRef.current;
    if (!qrCanvas) return;

    const pass = document.createElement('canvas');
    pass.width = 760;
    pass.height = 340;
    const ctx = pass.getContext('2d');

    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, pass.width, pass.height);

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(20, 20, pass.width - 40, pass.height - 40);

    ctx.fillStyle = '#4f46e5';
    ctx.fillRect(20, 20, 12, pass.height - 40);

    ctx.fillStyle = '#4f46e5';
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText('OFFICIAL EVENT PASS · FREE ADMISSION', 52, 62);

    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 28px sans-serif';
    ctx.fillText(String(event.title).slice(0, 32), 52, 104);

    ctx.fillStyle = '#475569';
    ctx.font = '16px sans-serif';
    ctx.fillText(`${formattedDate} · ${event.startTime}–${event.endTime} (${event.timeZone})`, 52, 138);
    ctx.fillText(
      event.mode === 'online' ? 'Online Event' : String(event.venue || '').slice(0, 46),
      52,
      166,
    );

    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText(registration.participantName, 52, 224);

    ctx.fillStyle = '#475569';
    ctx.font = '15px sans-serif';
    ctx.fillText(`Tier: ${registration.ticketCategoryName}   |   ID: ${registration.registrationCode}`, 52, 254);

    ctx.drawImage(qrCanvas, 536, 92, 168, 168);

    const link = document.createElement('a');
    link.download = `ticket-${registration.registrationCode}.png`;
    link.href = pass.toDataURL('image/png');
    link.click();
  }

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

            <div className="mt-5 p-4 rounded-xl bg-indigo-50 border border-indigo-200 flex flex-wrap items-center justify-between gap-4">
              <div className="grid gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-indigo-700">Registration ID</p>
                  <p className="text-2xl font-bold font-mono text-slate-900 mt-0.5">{registration.registrationCode}</p>
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-indigo-700">Ticket Category</p>
                  <p className="text-sm font-bold text-slate-900 mt-0.5">{registration.ticketCategoryName} · Free</p>
                </div>
              </div>
              <div className="bg-white p-2.5 rounded-xl border border-indigo-200 grid place-items-center">
                <canvas ref={qrCanvasRef} aria-label={`QR code for ${registration.registrationCode}`} />
                <span className="text-[11px] text-slate-500 mt-1">Scan at check-in</span>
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
            <button type="button" className="quiet-button" onClick={downloadTicket}>
              Download QR Ticket
            </button>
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
