// Shared request helper: the ONLY place in the client that calls fetch.
// books.js and authors.js build on it.

const BASE_URL = import.meta.env.VITE_API_URL;

if (!BASE_URL) {
  console.error('VITE_API_URL is not set. Copy client/.env.example to client/.env');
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
  // Content-Type is set ONLY when there is a body
  const options =
    body === undefined
      ? { method, signal }
      : {
          method,
          signal,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        };

  const response = await fetch(`${BASE_URL}${path}`, options);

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