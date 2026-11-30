// Author requests, built on the same shared helper as books.js
import { request } from './request.js';

export function getAuthors(signal) {
  return request('/api/authors', { signal });
}

export function createAuthor(author) {
  return request('/api/authors', { method: 'POST', body: author });
}

export function deleteAuthor(id) {
  return request(`/api/authors/${encodeURIComponent(id)}`, { method: 'DELETE' });
}