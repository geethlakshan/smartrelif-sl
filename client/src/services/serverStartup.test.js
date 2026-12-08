import { afterEach, expect, it, vi } from 'vitest';
import { api, ApiError } from './api';
import { waitForServer } from './serverStartup';

vi.mock('./api', async (importOriginal) => ({
  ...await importOriginal(),
  api: { get: vi.fn() },
}));

afterEach(() => {
  vi.useRealTimers();
  vi.resetAllMocks();
});

it('retries a cold server before allowing sign-in', async () => {
  vi.useFakeTimers();
  api.get.mockRejectedValueOnce(new ApiError('Starting', 503)).mockResolvedValueOnce({ status: 'ok' });

  const startup = waitForServer(new AbortController().signal);
  await vi.advanceTimersByTimeAsync(3_000);
  await startup;

  expect(api.get).toHaveBeenCalledTimes(2);
  expect(api.get).toHaveBeenLastCalledWith('/api/health', expect.objectContaining({
    authenticated: false,
    cache: 'no-store',
  }));
});
