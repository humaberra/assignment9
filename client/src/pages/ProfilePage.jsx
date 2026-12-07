import { useEffect, useState } from 'react';
import { getMe } from '../api/auth.js';
import UserBar from '../components/UserBar.jsx';

// Shows what GET /api/me returns for the current token
export default function ProfilePage() {
  const [me, setMe] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    getMe(controller.signal)
      .then(setMe)
      .catch((err) => {
        if (err.name !== 'AbortError') {
          setError(err.message);
        }
      });
    return () => controller.abort();
  }, []);

  return (
    <div className="app">
      <UserBar />
      <h1>Profile</h1>
      <section className="panel">
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        {!error && !me && <p className="muted">Loading…</p>}
        {me && (
          <dl>
            <dt>Email</dt>
            <dd>{me.email}</dd>
            <dt>Role</dt>
            <dd>{me.role}</dd>
            <dt>Account created</dt>
            <dd>{new Date(me.createdAt).toLocaleString()}</dd>
            <dt>User id</dt>
            <dd>{me.id}</dd>
          </dl>
        )}
      </section>
    </div>
  );
}
