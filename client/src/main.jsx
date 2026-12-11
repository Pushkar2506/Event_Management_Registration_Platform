import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';

const statusMessages = {
  checking: 'Checking the database connection…',
  ready: 'API and database are connected.',
  unconfigured: 'Set DATABASE_URL in server/.env to connect the database.',
  unavailable: 'The API is running, but the database is unavailable.',
  offline: 'The API is unavailable.',
};

function App() {
  const [status, setStatus] = useState('checking');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const request = new AbortController();

    async function checkHealth() {
      try {
        const response = await fetch('/api/health', { signal: request.signal });
        const health = await response.json();

        if (response.ok && health.database === 'connected') {
          setStatus('ready');
        } else if (health.database === 'unconfigured') {
          setStatus('unconfigured');
        } else {
          setStatus(health.database === 'unavailable' ? 'unavailable' : 'offline');
        }
      } catch {
        if (!request.signal.aborted) setStatus('offline');
      }
    }

    void checkHealth();
    return () => request.abort();
  }, [attempt]);

  return (
    <main className="mx-auto flex min-h-svh max-w-3xl items-center px-6 py-16 sm:px-12">
      <section className="w-full rounded-3xl border border-slate-200 bg-white p-8 shadow-sm sm:p-12">
        <h1 className="text-3xl font-semibold tracking-tight text-slate-950 sm:text-4xl">
          Event Management Platform
        </h1>
        <div className="mt-8 rounded-xl border border-slate-200 bg-slate-50 p-5">
          <h2 className="text-sm font-semibold text-slate-950">Connection status</h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-700" role="status">
            {statusMessages[status]}
          </p>
          <button
            type="button"
            disabled={status === 'checking'}
            className="mt-4 rounded-lg bg-teal-800 px-4 py-2 text-sm font-medium text-white hover:bg-teal-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800 disabled:opacity-50"
            onClick={() => {
              setStatus('checking');
              setAttempt((current) => current + 1);
            }}
          >
            Check again
          </button>
        </div>
      </section>
    </main>
  );
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
