import { useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { authRequest } from './auth.js';
import { WorkspaceBrand } from './WorkspaceBrand.jsx';

export function WorkspaceLayout({ onSignedOut }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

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
          <Link to="/dashboard" aria-label="Event Management Platform dashboard">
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

        <nav className="workspace-sidebar-nav" aria-label="Primary">
          <NavLink to="/dashboard" end className="workspace-nav-link" onClick={() => setMenuOpen(false)}>
            Overview
          </NavLink>
          <NavLink to="/events/new" className="workspace-nav-link" onClick={() => setMenuOpen(false)}>
            Create event
          </NavLink>
          <NavLink to="/status" className="workspace-nav-link" onClick={() => setMenuOpen(false)}>
            Connection status
          </NavLink>
        </nav>

        <div className="workspace-sidebar-footer">
          <button className="quiet-button w-full" type="button" onClick={signOut} disabled={pending}>
            {pending ? 'Signing out…' : 'Sign out'}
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
              <Link className="workspace-topbar-brand" to="/dashboard" aria-label="Event Management Platform dashboard">
                <WorkspaceBrand />
              </Link>
            </div>
            <nav className="dashboard-nav" aria-label="Account">
              <Link className="text-link text-sm" to="/status">Connection status</Link>
              <button className="quiet-button" type="button" onClick={signOut} disabled={pending}>
                {pending ? 'Signing out…' : 'Sign out'}
              </button>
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
