import { StrictMode, useCallback, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AdminPage } from './admin/AdminPage.jsx';
import { AuthPage } from './AuthPage.jsx';
import { ConnectionStatus } from './ConnectionStatus.jsx';
import { Dashboard } from './Dashboard.jsx';
import { EditEventPage, EventEditor } from './events/EventEditor.jsx';
import { EventManagePage } from './events/EventManagePage.jsx';
import { FormBuilder } from './forms/FormBuilder.jsx';
import { LandingPage } from './LandingPage.jsx';
import { LandingPageBuilder } from './landingPages/LandingPageBuilder.jsx';
import { ConfirmationPage } from './public/ConfirmationPage.jsx';
import { PublicEventPage } from './public/PublicEventPage.jsx';
import { TicketManager } from './tickets/TicketManager.jsx';
import { WorkspaceBrand } from './WorkspaceBrand.jsx';
import { WorkspaceLayout } from './WorkspaceLayout.jsx';
import { authRequest } from './auth.js';
import './styles.css';
import './events/events.css';
import './landingPages/landing-page.css';

function App() {
  const [account, setAccount] = useState({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const request = new AbortController();

    authRequest('/me', { signal: request.signal })
      .then(({ organization }) => setAccount({ status: 'signed-in', organization }))
      .catch((error) => {
        if (request.signal.aborted) return;
        setAccount({ status: error.status === 401 ? 'signed-out' : 'unavailable' });
      });

    return () => request.abort();
  }, [attempt]);

  const signedIn = account.status === 'signed-in';
  const signIn = (organization) => setAccount({ status: 'signed-in', organization });
  const signOut = useCallback(() => setAccount({ status: 'signed-out' }), []);

  let accountRoutes;
  if (account.status === 'loading' || account.status === 'unavailable') {
    accountRoutes = (
      <Route path="*" element={
        <main className="session-screen">
          {account.status === 'loading' ? (
            <div className="session-loader" role="status" aria-live="polite" aria-busy="true">
              <WorkspaceBrand />
              <div className="session-progress" aria-hidden="true">
                <span className="session-progress-bar" />
              </div>
              <p className="session-caption">Preparing your workspace…</p>
            </div>
          ) : (
            <section className="status-card session-error-card" aria-labelledby="service-unavailable-heading">
              <WorkspaceBrand />
              <h1 id="service-unavailable-heading" className="display-title text-3xl mt-5">
                Account services are unavailable
              </h1>
              <p className="field-help mt-2">
                We could not verify your session right now. Please check your connection and try again.
              </p>
              <button
                className="primary-button mt-5"
                type="button"
                onClick={() => {
                  setAccount({ status: 'loading' });
                  setAttempt((current) => current + 1);
                }}
              >
                Try again
              </button>
            </section>
          )}
        </main>
      } />
    );
  } else {
    accountRoutes = (
      <>
        <Route path="/" element={<LandingPage signedIn={signedIn} />} />
        <Route path="/login" element={signedIn
          ? <Navigate to="/dashboard" replace />
          : <AuthPage key="login" onAuthenticated={signIn} />}
        />
        <Route path="/signup" element={signedIn
          ? <Navigate to="/dashboard" replace />
          : <AuthPage key="signup" signup onAuthenticated={signIn} />}
        />
        <Route element={signedIn ? <WorkspaceLayout organization={account.organization} onSignedOut={signOut} /> : <Navigate to="/login" replace />}>
          <Route path="/dashboard" element={<Dashboard organization={account.organization} onUnauthorized={signOut} />} />
          <Route path="/events/new" element={<EventEditor organization={account.organization} onUnauthorized={signOut} />} />
          <Route path="/events/:id/edit" element={<EditEventPage organization={account.organization} onUnauthorized={signOut} />} />
          <Route path="/events/:id/manage" element={<EventManagePage onUnauthorized={signOut} />} />
          <Route path="/events/:id/builder" element={<LandingPageBuilder onUnauthorized={signOut} />} />
          <Route path="/events/:id/form" element={<FormBuilder onUnauthorized={signOut} />} />
          <Route path="/events/:id/tickets" element={<TicketManager onUnauthorized={signOut} />} />
        </Route>
        <Route path="*" element={<Navigate to={signedIn ? '/dashboard' : '/'} replace />} />
      </>
    );
  }

  return (
    <Routes>
      <Route path="/status" element={<ConnectionStatus />} />
      <Route path="/admin" element={<AdminPage />} />
      <Route path="/event/:slug" element={<PublicEventPage />} />
      <Route path="/event/:slug/confirmation/:code" element={<ConfirmationPage />} />
      {accountRoutes}
    </Routes>
  );
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
);
