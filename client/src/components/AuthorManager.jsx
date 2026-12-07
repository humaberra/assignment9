import { useState } from 'react';
import ErrorMessage from './ErrorMessage.jsx';

// One author row. An administrator can edit it in place or delete it.
function AuthorRow({ author, canManage, busy, onUpdate, onDelete }) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(author.name);
  const [born, setBorn] = useState(author.born ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  function startEditing() {
    setName(author.name);
    setBorn(author.born ?? '');
    setError(null);
    setEditing(true);
  }

  async function handleSave(event) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      // The list changes only after the server confirms (no optimistic update)
      await onUpdate(author, { name, born: born === '' ? null : Number(born) });
      setEditing(false);
    } catch (err) {
      setError(err); // 400 validation, 409 duplicate name, 403 not admin ...
    } finally {
      setSaving(false);
    }
  }

  if (editing) {
    return (
      <li className="author-edit">
        <form onSubmit={handleSave} className="author-form">
          <label>
            Name
            <input value={name} onChange={(e) => setName(e.target.value)} />
          </label>
          <label>
            Born
            <input type="number" value={born} onChange={(e) => setBorn(e.target.value)} />
          </label>
          <ErrorMessage error={error} />
          <div className="form-actions">
            <button type="submit" disabled={saving}>
              {saving ? 'Saving…' : 'Save'}
            </button>
            <button type="button" disabled={saving} onClick={() => setEditing(false)}>
              Cancel
            </button>
          </div>
        </form>
      </li>
    );
  }

  return (
    <li>
      <span>
        {author.name}
        {author.born && <span className="muted"> ({author.born})</span>}
      </span>
      {canManage && (
        <span className="author-actions">
          <button type="button" disabled={busy} onClick={startEditing}>
            Edit
          </button>
          <button type="button" disabled={busy} onClick={() => onDelete(author)}>
            Delete
          </button>
        </span>
      )}
    </li>
  );
}

// A small form to add an author (any logged-in user may add one), and the
// list of authors. Edit and Delete buttons are shown ONLY to an administrator
// (canManage); the server enforces the same rule with a 403.
// The parent (BooksPage) talks to the server; this component only shows the result.
export default function AuthorManager({ authors, canManage, onAdd, onUpdate, onDelete, busyId, error }) {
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

      {/* e.g. the 409 "author still has books" or a 403 message from the server */}
      <ErrorMessage error={error} />

      <ul className="author-list">
        {authors.map((author) => (
          <AuthorRow
            key={author.id}
            author={author}
            canManage={canManage}
            busy={busyId === author.id}
            onUpdate={onUpdate}
            onDelete={onDelete}
          />
        ))}
      </ul>
    </section>
  );
}
