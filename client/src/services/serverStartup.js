import { api, ApiError } from './api';

const STARTUP_TIMEOUT_MS = 90_000;
const RETRY_DELAY_MS = 3_000;
const RETRYABLE_STATUS = new Set([0, 502, 503, 504]);

function waitForRetry(signal) {
  return new Promise((resolve) => {
    function finish() {
      clearTimeout(timer);
      signal.removeEventListener('abort', finish);
      resolve();
    }
    const timer = setTimeout(finish, RETRY_DELAY_MS);
    signal.addEventListener('abort', finish, { once: true });
    if (signal.aborted) finish();
  });
}

export async function waitForServer(cancelSignal) {
  const timeout = AbortSignal.timeout(STARTUP_TIMEOUT_MS);
  const signal = AbortSignal.any([cancelSignal, timeout]);

  while (!signal.aborted) {
    try {
      const health = await api.get('/api/health', {
        signal,
        authenticated: false,
        cache: 'no-store',
      });
      if (health.status === 'ok') return;
      throw new ApiError('The server returned an invalid health response.', 502);
    } catch (error) {
      if (signal.aborted) break;
      if (!RETRYABLE_STATUS.has(error.status)) throw error;
      await waitForRetry(signal);
    }
  }

  cancelSignal.throwIfAborted();
  throw new Error('The server took too long to start. Check your connection and try again.');
}
