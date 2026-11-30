import { useState } from 'react';
import { GENRES } from '../constants.js';
import ErrorMessage from './ErrorMessage.jsx';

const EMPTY_VALUES = {
  title: '',
  author: '',
  year: '',
  genre: 'fiction',
  read: false,
  rating: '',
  tags: '',
};

function toFormValues(book) {
  if (!book) {
    return EMPTY_VALUES;
  }
  return {
    title: book.title,
    author: book.author?.id ?? '', // the populated author { id, name }
    year: String(book.year),
    genre: book.genre,
    read: book.read,
    rating: book.rating === null ? '' : String(book.rating),
    tags: book.tags.join(', '),
  };
}

// "Classic, Space ,  " -> ["Classic", "Space"] (the server lower-cases them)
function parseTags(text) {
  return text
    .split(',')
    .map((tag) => tag.trim())
    .filter((tag) => tag !== '');
}

// Used for both adding (book = null) and editing (book = the book to replace)
export default function BookForm({ book, authors, onSubmit, onCancel }) {
  const [values, setValues] = useState(() => toFormValues(book));
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const isEditing = book !== null;

  function update(field, value) {
    setValues((prev) => ({ ...prev, [field]: value }));
  }

  // Unchecking "read" also clears the rating (a rating needs read = true)
  function handleReadChange(checked) {
    setValues((prev) => ({ ...prev, read: checked, rating: checked ? prev.rating : '' }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await onSubmit({
        title: values.title,
        author: values.author === '' ? null : values.author,
        year: values.year === '' ? null : Number(values.year),
        genre: values.genre,
        read: values.read,
        rating: values.rating === '' ? null : Number(values.rating),
        tags: parseTags(values.tags),
      });
      if (!isEditing) {
        setValues(EMPTY_VALUES);
      }
    } catch (err) {
      // Keep the whole error: its message AND the server's details
      setError(err);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form className="panel" onSubmit={handleSubmit}>
      <h2>{isEditing ? `Edit "${book.title}"` : 'Add a book'}</h2>

      <div className="form-grid">
        <label>
          Title
          <input value={values.title} onChange={(e) => update('title', e.target.value)} />
        </label>
        <label>
          Author
          <select value={values.author} onChange={(e) => update('author', e.target.value)}>
            <option value="">Choose an author…</option>
            {authors.map((author) => (
              <option key={author.id} value={author.id}>
                {author.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Year
          <input type="number" value={values.year} onChange={(e) => update('year', e.target.value)} />
        </label>
        <label>
          Genre
          <select value={values.genre} onChange={(e) => update('genre', e.target.value)}>
            {GENRES.map((genre) => (
              <option key={genre} value={genre}>
                {genre}
              </option>
            ))}
          </select>
        </label>
        <label>
          Tags (comma-separated)
          <input
            placeholder="classic, space"
            value={values.tags}
            onChange={(e) => update('tags', e.target.value)}
          />
        </label>
        <label className="inline">
          <input
            type="checkbox"
            checked={values.read}
            onChange={(e) => handleReadChange(e.target.checked)}
          />
          Read
        </label>
        <label>
          Rating
          <select
            value={values.rating}
            disabled={!values.read}
            onChange={(e) => update('rating', e.target.value)}
          >
            <option value="">No rating</option>
            {[1, 2, 3, 4, 5].map((n) => (
              <option key={n} value={n}>
                {n} ★
              </option>
            ))}
          </select>
        </label>
      </div>

      <ErrorMessage error={error} />

      <div className="form-actions">
        <button type="submit" disabled={submitting}>
          {submitting ? 'Saving…' : isEditing ? 'Save changes' : 'Add book'}
        </button>
        {isEditing && (
          <button type="button" onClick={onCancel} disabled={submitting}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}