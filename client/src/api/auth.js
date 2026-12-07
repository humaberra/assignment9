// Authentication requests. The password is only ever sent in a request
// BODY (never in a URL) and is never stored or logged by the client.
import { request } from './request.js';

// Returns { token, user }
export function login(email, password) {
  return request('/api/auth/login', { method: 'POST', body: { email, password } });
}

// Returns the new user (the server never sends a hash)
export function register(email, password) {
  return request('/api/auth/register', { method: 'POST', body: { email, password } });
}

// GET /api/me: the user the current token belongs to
export function getMe(signal) {
  return request('/api/me', { signal });
}
