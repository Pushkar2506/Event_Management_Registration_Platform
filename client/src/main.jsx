import { StrictMode, useCallback, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthPage } from './AuthPage.jsx';
import { ConnectionStatus } from './ConnectionStatus.jsx';
import { Dashboard } from './Dashboard.jsx';
import { EditEventPage, EventEditor } from './events/EventEditor.jsx';
import { FormBuilder } from './forms/FormBuilder.jsx';
import { LandingPageBuilder } from './landingPages/LandingPageBuilder.jsx';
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
        <main className="grid min-h-svh place-items-center px-5 py-12">
          <section className="status-card">
            {account.status === 'loading' ? (
              <p role="status">Checking your session…</p>
            ) : (
              <>
                <h1 className="display-title text-3xl">Account services are unavailable</h1>
                <button className="primary-button mt-5" type="button" onClick={() => {
                  setAccount({ status: 'loading' });
                  setAttempt((current) => current + 1);
                }}>
                  Try again
                </button>
              </>
            )}
          </section>
        </main>
      } />
    );
  } else {
    accountRoutes = (
      <>
        <Route path="/login" element={signedIn
          ? <Navigate to="/dashboard" replace />
          : <AuthPage key="login" onAuthenticated={signIn} />}
        />
        <Route path="/signup" element={signedIn
          ? <Navigate to="/dashboard" replace />
          : <AuthPage key="signup" signup onAuthenticated={signIn} />}
        />
        <Route element={signedIn ? <WorkspaceLayout onSignedOut={signOut} /> : <Navigate to="/login" replace />}>
          <Route path="/dashboard" element={<Dashboard organization={account.organization} onUnauthorized={signOut} />} />
          <Route path="/events/new" element={<EventEditor organization={account.organization} onUnauthorized={signOut} />} />
          <Route path="/events/:id/edit" element={<EditEventPage organization={account.organization} onUnauthorized={signOut} />} />
          <Route path="/events/:id/builder" element={<LandingPageBuilder onUnauthorized={signOut} />} />
          <Route path="/events/:id/form" element={<FormBuilder onUnauthorized={signOut} />} />
        </Route>
        <Route path="*" element={<Navigate to={signedIn ? '/dashboard' : '/login'} replace />} />
      </>
    );
  }

  return (
    <Routes>
      <Route path="/status" element={<ConnectionStatus />} />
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
