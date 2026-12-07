import { useState } from 'react';
import { Navigate, useLocation } from 'react-router';
import { useAuth } from '../AuthContext.jsx';
import ErrorMessage from '../components/ErrorMessage.jsx';

// One page with two modes: "login" and "register".
// The server's error messages (wrong credentials, duplicate email, invalid
// email, too short password ...) are shown as they are.
export default function LoginPage() {
  const { user, login, register, notice, clearNotice } = useAuth();
  const location = useLocation();
  const [mode, setMode] = useState('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  // The page the visitor originally asked for (set by ProtectedRoute)
  const from = location.state?.from;
  const target = from ? `${from.pathname}${from.search ?? ''}` : '/books';

  // Already logged in (or just logged in): go to that page
  if (user) {
    return <Navigate to={target} replace />;
  }

  const isLogin = mode === 'login';

  function switchMode() {
    setMode(isLogin ? 'register' : 'login');
    setError(null);
    clearNotice();
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      if (isLogin) {
        await login(email, password);
      } else {
        await register(email, password);
      }
      // The new session re-renders this page, and <Navigate> above redirects
    } catch (err) {
      setError(err);
      setSubmitting(false);
    }
  }

  return (
    <div className="auth-page">
      <form className="panel auth-form" onSubmit={handleSubmit} noValidate>
        <h1>Reading List</h1>
        <h2>{isLogin ? 'Log in' : 'Create an account'}</h2>

        {notice && (
          <p className="notice" role="status">
            {notice}
          </p>
        )}

        <label>
          Email
          <input
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        <label>
          Password
          <input
            type="password"
            autoComplete={isLogin ? 'current-password' : 'new-password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        {!isLogin && <p className="muted">At least 8 characters (at most 72 bytes).</p>}

        <ErrorMessage error={error} />

        <button type="submit" disabled={submitting}>
          {submitting ? 'Please wait…' : isLogin ? 'Log in' : 'Create account'}
        </button>

        <p className="muted">
          {isLogin ? 'No account yet?' : 'Already have an account?'}{' '}
          <button type="button" className="link-button" onClick={switchMode} disabled={submitting}>
            {isLogin ? 'Create one' : 'Log in'}
          </button>
        </p>
      </form>
    </div>
  );
}
