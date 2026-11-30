// Book requests. Components never call fetch: they use these functions.
import { request, send, toQueryString } from './request.js';

// Returns { books, total }: the body is the page of books, and the total
// number of matching books comes from the X-Total-Count header.
export async function getBooks(params = {}, signal) {
  const { data, headers } = await send(`/api/books${toQueryString(params)}`, { signal });
  return { books: data, total: Number(headers.get('X-Total-Count') ?? data.length) };
}

export function getBook(id, signal) {
  return request(`/api/books/${encodeURIComponent(id)}`, { signal });
}

export function createBook(book) {
  return request('/api/books', { method: 'POST', body: book });
}

// PUT: replace the whole book
export function replaceBook(id, book) {
  return request(`/api/books/${encodeURIComponent(id)}`, { method: 'PUT', body: book });
}

// PATCH: change only some fields (read, rating)
export function updateBook(id, changes) {
  return request(`/api/books/${encodeURIComponent(id)}`, { method: 'PATCH', body: changes });
}

export function deleteBook(id) {
  return request(`/api/books/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export function getStats(signal) {
  return request('/api/stats', { signal });
}