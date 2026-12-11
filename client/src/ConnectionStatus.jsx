import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

const statusMessages = {
  checking: 'Checking the database connection…',
  ready: 'API and database are connected.',
  unconfigured: 'Set DATABASE_URL in server/.env to connect the database.',
  unavailable: 'The API is running, but the database is unavailable.',
  offline: 'The API is unavailable.',
};

export function ConnectionStatus() {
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
    <main className="grid min-h-svh place-items-center px-5 py-12">
      <section className="status-card">
        <h1 className="display-title text-4xl sm:text-5xl">
          Connection status
        </h1>
        <div className="mt-6 border-t border-[var(--line)] pt-5">
          <p className="text-sm leading-relaxed text-[var(--muted-ink)]" role="status">
            {statusMessages[status]}
          </p>
          <button
            type="button"
            disabled={status === 'checking'}
            className="primary-button mt-4"
            onClick={() => {
              setStatus('checking');
              setAttempt((current) => current + 1);
            }}
          >
            Check again
          </button>
        </div>
        <Link className="text-link mt-6 inline-block text-sm" to="/">Back to the app</Link>
      </section>
    </main>
  );
}

