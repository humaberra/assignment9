import { useState } from 'react';
import ErrorMessage from './ErrorMessage.jsx';

// A small form to add an author, and the list of authors with a delete button.
// The parent (App) talks to the server; this component only shows the result.
export default function AuthorManager({ authors, onAdd, onDelete, busyId, error }) {
  const [name, setName] = useState('');
  const [born, setBorn] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState(null);

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitting(true);
    setFormError(null);
    try {
      await onAdd({ name, ...(born !== '' && { born: Number(born) }) });
      setName('');
      setBorn('');
    } catch (err) {
      setFormError(err); // duplicate name (409), invalid year (400), ...
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="panel">
      <h2>Authors</h2>

      <form onSubmit={handleSubmit} className="author-form">
        <label>
          Name
          <input value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label>
          Born
          <input type="number" value={born} onChange={(e) => setBorn(e.target.value)} />
        </label>
        <button type="submit" disabled={submitting}>
          {submitting ? 'Adding…' : 'Add author'}
        </button>
      </form>
      <ErrorMessage error={formError} />

      {/* e.g. the 409 "author still has books" message from the server */}
      <ErrorMessage error={error} />

      <ul className="author-list">
        {authors.map((author) => (
          <li key={author.id}>
            {author.name}
            {author.born && <span className="muted"> ({author.born})</span>}{' '}
            <button
              type="button"
              disabled={busyId === author.id}
              onClick={() => onDelete(author)}
            >
              Delete
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}