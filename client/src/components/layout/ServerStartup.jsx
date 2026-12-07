import { useEffect, useState } from 'react';
import { waitForServer } from '../../services/serverStartup';
import { ErrorState } from '../ui/States';

export default function ServerStartup({ children }) {
  const [attempt, setAttempt] = useState(0);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    waitForServer(controller.signal)
      .then(() => { if (!controller.signal.aborted) setReady(true); })
      .catch((err) => { if (!controller.signal.aborted) setError(err); });
    return () => controller.abort();
  }, [attempt]);

  if (ready) return children;

  function retry() {
    setError(null);
    setAttempt((previous) => previous + 1);
  }

  return (
    <main className="grid min-h-screen place-items-center bg-surface p-4">
      <div className="w-full max-w-sm rounded-2xl border border-slate-100 bg-white p-8 shadow-sm">
        <img src="/logo.svg" alt="SmartRelief SL" className="mx-auto h-16 w-auto" />
        {error ? (
          <div className="mt-6">
            <ErrorState error={error} onRetry={retry} />
          </div>
        ) : (
          <>
            <div className="mt-6 text-center" role="status">
              <p className="font-semibold text-slate-900">Starting SmartRelief SL…</p>
              <p className="mt-1 text-sm text-slate-600">The server may take a minute to start.</p>
            </div>
            <div className="mt-6 space-y-4 motion-safe:animate-pulse" aria-hidden="true">
              <div className="h-10 rounded-lg bg-slate-100" />
              <div className="h-10 rounded-lg bg-slate-100" />
              <div className="h-10 rounded-lg bg-primary-100" />
            </div>
          </>
        )}
      </div>
    </main>
  );
}
