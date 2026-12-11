import { useState } from 'react';
import { Link } from 'react-router-dom';
import { authRequest } from './auth.js';
import { WorkspaceBrand } from './WorkspaceBrand.jsx';

export function Dashboard({ organization, onSignedOut }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(false);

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
    <>
      <header className="dashboard-header">
        <div className="dashboard-container dashboard-header-inner">
          <Link to="/dashboard" aria-label="Event Management Platform dashboard"><WorkspaceBrand /></Link>
          <nav className="dashboard-nav" aria-label="Account">
            <Link className="text-link text-sm" to="/status">Connection status</Link>
            <button className="quiet-button" type="button" onClick={signOut} disabled={pending}>
              {pending ? 'Signing out…' : 'Sign out'}
            </button>
          </nav>
        </div>
      </header>
      <main className="dashboard-container dashboard-content">
        {error && <p className="form-alert mb-5" role="alert">Could not sign out. Please try again.</p>}
        <h1 className="display-title dashboard-title">Organization dashboard</h1>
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
      </main>
    </>
  );
}
