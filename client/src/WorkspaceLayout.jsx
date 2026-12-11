import { useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { authRequest } from './auth.js';
import { WorkspaceBrand } from './WorkspaceBrand.jsx';

function pageTitleForPath(pathname) {
  if (pathname === '/events/new') return 'Create Event';
  if (pathname.endsWith('/manage')) return 'Manage Event';
  if (pathname.endsWith('/builder')) return 'Landing Page Builder';
  if (pathname.endsWith('/form')) return 'Registration Form Builder';
  if (pathname.endsWith('/tickets')) return 'Tickets & Capacity';
  if (pathname.endsWith('/edit')) return 'Edit Event';
  return 'Dashboard Overview';
}

export function WorkspaceLayout({ organization, onSignedOut }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const { pathname } = useLocation();
  const pageTitle = pageTitleForPath(pathname);

  async function signOut() {
    setPending(true);
    setError(false);
    try {
      await authRequest('/logout', { method: 'POST' });
      onSignedOut();
    } catch {
      setError(true);
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="workspace-shell">
      {menuOpen && (
        <div
          className="workspace-backdrop"
          aria-hidden="true"
          onClick={() => setMenuOpen(false)}
        />
      )}

      <aside
        id="workspace-sidebar"
        className={menuOpen ? 'workspace-sidebar workspace-sidebar-open' : 'workspace-sidebar'}
        aria-label="Workspace navigation"
      >
        <div className="workspace-sidebar-header">
          <Link to="/dashboard" aria-label="EventFlow dashboard">
            <WorkspaceBrand />
          </Link>
          <button
            type="button"
            className="quiet-button workspace-menu-close"
            onClick={() => setMenuOpen(false)}
            aria-label="Close navigation menu"
          >
            Close
          </button>
        </div>

        <p className="workspace-sidebar-section-label">Workspace</p>
        <nav className="workspace-sidebar-nav" aria-label="Primary">
          <NavLink to="/dashboard" end className="workspace-nav-link" onClick={() => setMenuOpen(false)}>
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="3" y="3" width="7" height="9" rx="1.5" />
              <rect x="14" y="3" width="7" height="5" rx="1.5" />
              <rect x="14" y="12" width="7" height="9" rx="1.5" />
              <rect x="3" y="16" width="7" height="5" rx="1.5" />
            </svg>
            <span>Overview</span>
          </NavLink>
          <NavLink to="/events/new" className="workspace-nav-link" onClick={() => setMenuOpen(false)}>
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="12" cy="12" r="9" />
              <path d="M12 8v8M8 12h8" />
            </svg>
            <span>Create Event</span>
          </NavLink>
        </nav>

        <div className="workspace-sidebar-footer">
              {organization && (
                <div className="workspace-org-card">
                  {organization.logoUrl ? (
                    <img className="workspace-org-avatar" src={organization.logoUrl} alt="" />
                  ) : (
                    <span className="workspace-org-avatar workspace-org-avatar-fallback" aria-hidden="true">
                      {Array.from(organization.name || 'O')[0]?.toUpperCase()}
                    </span>
                  )}
                  <div className="workspace-org-meta">
                    <p className="workspace-org-name">{organization.name}</p>
                    <p className="workspace-org-email">{organization.email}</p>
                  </div>
                </div>
              )}
              <button className="workspace-sidebar-signout" type="button" onClick={signOut} disabled={pending}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                  <polyline points="16 17 21 12 16 7" />
                  <line x1="21" y1="12" x2="9" y2="12" />
                </svg>
                <span>{pending ? 'Signing out…' : 'Sign out'}</span>
              </button>
            </div>
      </aside>

      <div className="workspace-main">
        <header className="dashboard-header">
          <div className="dashboard-container dashboard-header-inner">
            <div className="workspace-topbar-left">
              <button
                type="button"
                className="quiet-button workspace-menu-toggle"
                aria-expanded={menuOpen}
                aria-controls="workspace-sidebar"
                onClick={() => setMenuOpen((open) => !open)}
              >
                Menu
              </button>
              <Link className="workspace-topbar-brand" to="/dashboard" aria-label="EventFlow dashboard">
                <WorkspaceBrand />
              </Link>
              <span className="workspace-topbar-title hidden sm:inline">{pageTitle}</span>
            </div>
            <nav className="dashboard-nav" aria-label="Quick actions">
              {pathname !== '/events/new' && (
                <Link className="primary-button" to="/events/new">+ New Event</Link>
              )}
            </nav>
          </div>
        </header>

        {error && (
          <div className="dashboard-container mt-5">
            <p className="form-alert" role="alert">Could not sign out. Please try again.</p>
          </div>
        )}
        <Outlet />
      </div>
    </div>
  );
}
