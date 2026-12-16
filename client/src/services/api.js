/**
 * The single place the frontend talks to the Express API.
 *
 * Why one wrapper instead of calling fetch() in every component:
 *  - the JWT from the login page (SRSL-31) is attached to every request here, once;
 *  - every error is turned into the same ApiError shape, so screens handle
 *    failures the same way;
 *  - if the backend URL or auth scheme changes, only this file changes.
 */

// Empty in development: Vite proxies /api to localhost:5000 (see vite.config.js).
const BASE_URL = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '');

// Key the login page should use when it saves the token (SRSL-31).
export const TOKEN_STORAGE_KEY = 'srsl_token';

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export function getToken() {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null; // storage can be blocked (private mode); treat as logged out
  }
}

export async function request(path, { method = 'GET', body, signal, authenticated = true, cache, download = false } = {}) {
  const headers = { Accept: download ? '*/*' : 'application/json' };
  const multipart = body instanceof FormData;
  if (body !== undefined && !multipart) headers['Content-Type'] = 'application/json';
  const token = authenticated ? getToken() : null;
  if (token) headers.Authorization = `Bearer ${token}`;

  let response;
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      method,
      headers,
      body: multipart || body === undefined ? body : JSON.stringify(body),
      signal,
      cache,
    });
  } catch (err) {
    if (err.name === 'AbortError') throw err;
    // Render's free tier sleeps; the first request after a while can fail or be slow.
    throw new ApiError('Cannot reach the server. Check your connection and try again.', 0);
  }

  if (download && response.ok) return response.blob();
  const data = await response.json().catch(() => ({}));

  // The backend wraps every reply as { success, message, ... } (see authController.js).
  if (!response.ok || data.success === false) {
    if (authenticated && response.status === 401) {
      // Let the app shell send the user back to the login page.
      window.dispatchEvent(new CustomEvent('srsl:unauthorized'));
    }
    throw new ApiError(data.message || `Request failed (${response.status})`, response.status);
  }
  return data;
}

export const api = {
  get: (path, opts) => request(path, { ...opts, method: 'GET' }),
  post: (path, body, opts) => request(path, { ...opts, method: 'POST', body }),
  put: (path, body, opts) => request(path, { ...opts, method: 'PUT', body }),
  delete: (path, opts) => request(path, { ...opts, method: 'DELETE' }),
  download: (path) => request(path, { download: true }),
};

// Sample data is used unless VITE_USE_MOCKS is explicitly "false".
export const USE_MOCKS = import.meta.env.VITE_USE_MOCKS !== 'false';
