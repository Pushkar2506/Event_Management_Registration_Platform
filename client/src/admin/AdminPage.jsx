import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiRequest } from '../api.js';
import { WorkspaceBrand } from '../WorkspaceBrand.jsx';

export function AdminPage() {
  const [auth, setAuth] = useState({ status: 'loading' });
  const [loginError, setLoginError] = useState('');
  const [loginPending, setLoginPending] = useState(false);
  const [overview, setOverview] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [refreshTick, setRefreshTick] = useState(0);

  useEffect(() => {
    const request = new AbortController();
    apiRequest('/api/admin/me', { signal: request.signal })
      .then(({ admin }) => setAuth({ status: 'signed-in', admin }))
      .catch(() => {
        if (!request.signal.aborted) setAuth({ status: 'signed-out' });
      });
    return () => request.abort();
  }, []);

  useEffect(() => {
    if (auth.status !== 'signed-in') return undefined;
    const request = new AbortController();
    apiRequest('/api/admin/overview', { signal: request.signal })
      .then((data) => setOverview(data))
      .catch(() => {});
    return () => request.abort();
  }, [auth.status, refreshTick]);

  async function handleLogin(event) {
    event.preventDefault();
    if (loginPending) return;
    setLoginPending(true);
    setLoginError('');
    const values = Object.fromEntries(new FormData(event.currentTarget));
    try {
      const { admin } = await apiRequest('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(values),
      });
      setAuth({ status: 'signed-in', admin });
    } catch (failure) {
      setLoginError(failure.message);
    } finally {
      setLoginPending(false);
    }
  }

  async function handleLogout() {
    await apiRequest('/api/admin/logout', { method: 'POST' }).catch(() => {});
    setOverview(null);
    setAuth({ status: 'signed-out' });
  }

  async function toggleOrganization(org) {
    setBusyId(org.id);
    try {
      await apiRequest(`/api/admin/organizations/${org.id}/active`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive: !org.isActive }),
      });
      setRefreshTick((t) => t + 1);
    } finally {
      setBusyId(null);
    }
  }

  async function toggleTakedown(evt) {
    setBusyId(evt.id);
    try {
      await apiRequest(`/api/admin/events/${evt.id}/takedown`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ takenDown: !evt.isTakenDown }),
      });
      setRefreshTick((t) => t + 1);
    } finally {
      setBusyId(null);
    }
  }

  if (auth.status === 'loading') {
    return (
      <main className="session-screen">
        <div className="session-loader" role="status" aria-busy="true">
          <WorkspaceBrand />
          <div className="session-progress" aria-hidden="true">
            <span className="session-progress-bar" />
          </div>
          <p className="session-caption">Checking admin session…</p>
        </div>
      </main>
    );
  }

  if (auth.status === 'signed-out') {
    return (
      <main className="session-screen">
        <section className="status-card" aria-labelledby="admin-login-heading">
          <Link to="/" aria-label="EventFlow home">
            <WorkspaceBrand />
          </Link>
          <h1 id="admin-login-heading" className="display-title text-2xl mt-5">Platform Admin Sign In</h1>
          <p className="field-help mt-1">Sign in to manage organizations and moderate events.</p>

          <form className="auth-form mt-5" onSubmit={handleLogin}>
            {loginError && <p className="form-alert" role="alert">{loginError}</p>}
            <div>
              <label className="field-label" htmlFor="admin-email">Admin email</label>
              <input id="admin-email" name="email" type="email" required className="field-control form-input" />
            </div>
            <div>
              <label className="field-label" htmlFor="admin-password">Password</label>
              <input id="admin-password" name="password" type="password" required className="field-control form-input" />
            </div>
            <button type="submit" className="primary-button auth-submit" disabled={loginPending}>
              {loginPending ? 'Signing in…' : 'Sign in as Admin'}
            </button>
          </form>
        </section>
      </main>
    );
  }

  const stats = overview?.stats;
  const organizations = overview?.organizations ?? [];
  const events = overview?.events ?? [];

  return (
    <div className="min-h-svh bg-slate-50">
      <header className="dashboard-header">
        <div className="dashboard-container dashboard-header-inner">
          <div className="flex items-center gap-3">
            <Link to="/"><WorkspaceBrand /></Link>
            <span className="event-status event-status-published">Platform Admin</span>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-sm text-slate-600 hidden sm:inline">{auth.admin.email}</span>
            <button type="button" className="quiet-button" onClick={handleLogout}>Sign out</button>
          </div>
        </div>
      </header>

      <main className="dashboard-container dashboard-content">
        <h1 className="display-title dashboard-title">Platform Administration</h1>
        <p className="dashboard-subtitle mb-6">Monitor all organizations, events, and platform-wide registrations.</p>

        <section className="summary-grid" aria-label="Platform stats">
          <article className="summary-card">
            <span className="summary-label">Organizations</span>
            <p className="summary-value">{stats ? stats.totalOrganizations : '—'}</p>
            <p className="summary-hint">{stats ? `${stats.activeOrganizations} active` : ''}</p>
          </article>
          <article className="summary-card">
            <span className="summary-label">Total Events</span>
            <p className="summary-value">{stats ? stats.totalEvents : '—'}</p>
            <p className="summary-hint">{stats ? `${stats.publishedEvents} published` : ''}</p>
          </article>
          <article className="summary-card">
            <span className="summary-label">Platform Registrations</span>
            <p className="summary-value">{stats ? stats.totalRegistrations : '—'}</p>
            <p className="summary-hint">Across all organizations</p>
          </article>
        </section>

        <section className="dashboard-panel mb-6" aria-labelledby="admin-orgs-heading">
          <div className="dashboard-panel-header">
            <h2 id="admin-orgs-heading" className="dashboard-panel-title">Organizations ({organizations.length})</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-4 font-semibold">Organization</th>
                  <th className="py-3 px-4 font-semibold">Contact</th>
                  <th className="py-3 px-4 font-semibold">Events</th>
                  <th className="py-3 px-4 font-semibold">Registrations</th>
                  <th className="py-3 px-4 font-semibold">Status</th>
                  <th className="py-3 px-4 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {organizations.map((org) => (
                  <tr key={org.id} className="border-b border-slate-100">
                    <td className="py-3 px-4 font-semibold">{org.name}</td>
                    <td className="py-3 px-4 text-slate-600">{org.email}</td>
                    <td className="py-3 px-4">{org.eventCount}</td>
                    <td className="py-3 px-4">{org.registrationCount}</td>
                    <td className="py-3 px-4">
                      <span className={`event-status ${org.isActive ? 'event-status-published' : 'event-status-cancelled'}`}>
                        {org.isActive ? 'Active' : 'Deactivated'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        className="quiet-button"
                        disabled={busyId === org.id}
                        onClick={() => toggleOrganization(org)}
                      >
                        {org.isActive ? 'Deactivate' : 'Activate'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="dashboard-panel" aria-labelledby="admin-events-heading">
          <div className="dashboard-panel-header">
            <h2 id="admin-events-heading" className="dashboard-panel-title">All Events ({events.length})</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-4 font-semibold">Event</th>
                  <th className="py-3 px-4 font-semibold">Organization</th>
                  <th className="py-3 px-4 font-semibold">Date</th>
                  <th className="py-3 px-4 font-semibold">Registrations</th>
                  <th className="py-3 px-4 font-semibold">Status</th>
                  <th className="py-3 px-4 font-semibold text-right">Moderation</th>
                </tr>
              </thead>
              <tbody>
                {events.map((evt) => (
                  <tr key={evt.id} className="border-b border-slate-100">
                    <td className="py-3 px-4 font-semibold">{evt.title}</td>
                    <td className="py-3 px-4 text-slate-600">{evt.organizationName}</td>
                    <td className="py-3 px-4">{evt.eventDate}</td>
                    <td className="py-3 px-4">{evt.registrationCount}</td>
                    <td className="py-3 px-4">
                      <span className={`event-status ${evt.isTakenDown ? 'event-status-cancelled' : `event-status-${evt.status}`}`}>
                        {evt.isTakenDown ? 'Taken down' : evt.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        className="quiet-button"
                        disabled={busyId === evt.id}
                        onClick={() => toggleTakedown(evt)}
                      >
                        {evt.isTakenDown ? 'Restore' : 'Take down'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </div>
  );
}
