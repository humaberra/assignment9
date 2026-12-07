// Shared request helper: the ONLY place in the client that calls fetch.
// books.js, authors.js and auth.js build on it.

const BASE_URL = import.meta.env.VITE_API_URL;

if (!BASE_URL) {
  console.error('VITE_API_URL is not set. Copy client/.env.example to client/.env');
}

// The current token, kept in this module (not in React state) so that every
// request can read it synchronously. AuthContext sets it at start-up (from
// localStorage, BEFORE the first request), after login and after logout.
let authToken = null;

// Called when the API answers 401 to a request that DID carry a token,
// i.e. the token expired or became invalid. AuthContext registers it.
let unauthorizedHandler = null;

export function setAuthToken(token) {
  authToken = token;
}

export function setUnauthorizedHandler(handler) {
  unauthorizedHandler = handler;
}

// Builds "?genre=fiction&q=the%20hobbit" safely, skipping empty values.
// URLSearchParams takes care of encoding special characters.
export function toQueryString(params) {
  const entries = Object.entries(params)
    .filter(([, value]) => value !== '' && value !== null && value !== undefined)
    .map(([key, value]) => [key, String(value)]);
  const query = new URLSearchParams(entries).toString();
  return query ? `?${query}` : '';
}

// Sends a request and returns { data, headers }.
// A failed request throws an Error that also carries the HTTP status and the
// server's "details" array (one message per failing field), if there is one.
export async function send(path, { method = 'GET', body, signal } = {}) {
  // Remember which token THIS request carried (it may change meanwhile)
  const tokenSent = authToken;

  // Content-Type is set ONLY when there is a body,
  // Authorization ONLY when there is a token
  const headers = {
    ...(body !== undefined && { 'Content-Type': 'application/json' }),
    ...(tokenSent && { Authorization: `Bearer ${tokenSent}` }),
  };

  const options = {
    method,
    signal,
    headers,
    ...(body !== undefined && { body: JSON.stringify(body) }),
  };

  const response = await fetch(`${BASE_URL}${path}`, options);

  // A 401 for a request WITH a token means the session is over (expired or
  // invalid token). A 401 WITHOUT a token (a wrong password at login) is just
  // an error for the form, so the handler is not called then. The token must
  // also still be the CURRENT one: a late answer to a request sent with an
  // old token must not log out a session that was started in the meantime.
  if (response.status === 401 && tokenSent && tokenSent === authToken && unauthorizedHandler) {
    unauthorizedHandler();
  }

  // 204 No Content: there is no body to read
  if (response.status === 204) {
    return { data: null, headers: response.headers };
  }

  // Read JSON if possible (an unexpected non-JSON body becomes null)
  const data = await response.json().catch(() => null);

  if (!response.ok) {
    const error = new Error(data?.error ?? `Request failed with status ${response.status}`);
    error.status = response.status;
    error.details = Array.isArray(data?.details) ? data.details : [];
    throw error;
  }

  return { data, headers: response.headers };
}

// Most requests only need the body
export async function request(path, options) {
  const { data } = await send(path, options);
  return data;
}