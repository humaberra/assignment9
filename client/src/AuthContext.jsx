import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { setAuthToken, setUnauthorizedHandler } from './api/request.js';
import * as authApi from './api/auth.js';

// Only the token and the user object are stored, never the password.
const STORAGE_KEY = 'readingList.session';

// Reads { token, user } from localStorage. Anything unexpected (missing,
// broken JSON, wrong shape, storage blocked) means "no session".
function readStoredSession() {
  try {
    const session = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (
      typeof session?.token === 'string' &&
      typeof session.user?.id === 'string' &&
      typeof session.user.email === 'string' &&
      typeof session.user.role === 'string'
    ) {
      return { token: session.token, user: session.user };
    }
  } catch {
    // ignore: treated as logged out
  }
  return null;
}

function writeStoredSession(session) {
  try {
    if (session) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    } else {
      localStorage.removeItem(STORAGE_KEY);
    }
  } catch {
    // storage unavailable: the session then only lasts until the next reload
  }
}

// Runs ONCE, when this module is loaded: before React renders anything and
// therefore before the first request of a reloaded page. Child components'
// effects run BEFORE their parent's effects, so setting the token inside an
// effect of AuthProvider would be too late for BooksPage's first fetch.
const initialSession = readStoredSession();
setAuthToken(initialSession?.token ?? null);

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(initialSession);
  // A short message for the login page, e.g. "Your session has expired"
  const [notice, setNotice] = useState(null);

  // The ONE place that changes the session: request helper, storage and
  // state are always updated together (a new object, never mutated).
  const saveSession = useCallback((newSession) => {
    setAuthToken(newSession?.token ?? null);
    writeStoredSession(newSession);
    setSession(newSession);
  }, []);

  const login = useCallback(
    async (email, password) => {
      const { token, user } = await authApi.login(email, password);
      saveSession({ token, user });
      setNotice(null);
      return user;
    },
    [saveSession]
  );

  // Creates the account, then logs in with the same credentials
  const register = useCallback(
    async (email, password) => {
      await authApi.register(email, password);
      return login(email, password);
    },
    [login]
  );

  const logout = useCallback(() => {
    saveSession(null);
  }, [saveSession]);

  const clearNotice = useCallback(() => setNotice(null), []);

  // The API answered 401 to a request that carried our token: log out.
  // ProtectedRoute then sends the user to the login page (remembering the
  // page they were on), where the notice is shown.
  useEffect(() => {
    setUnauthorizedHandler(() => {
      saveSession(null);
      setNotice('Your session has expired. Please log in again.');
    });
    return () => setUnauthorizedHandler(null);
  }, [saveSession]);

  // After a reload, ask the server who the token belongs to. This refreshes
  // the stored user (e.g. a changed role) and, if the token has expired in
  // the meantime, the 401 logs the user out through the handler above.
  const hasSession = session !== null;
  useEffect(() => {
    if (!hasSession) {
      return undefined;
    }
    const controller = new AbortController();
    authApi
      .getMe(controller.signal)
      .then((user) => {
        setSession((prev) => {
          if (!prev) {
            return prev;
          }
          const updated = { ...prev, user };
          writeStoredSession(updated);
          return updated;
        });
      })
      .catch(() => {
        // 401 is handled by the unauthorized handler; other errors
        // (server down) keep the stored session
      });
    return () => controller.abort();
  }, [hasSession]);

  const value = useMemo(
    () => ({
      user: session?.user ?? null,
      token: session?.token ?? null,
      login,
      register,
      logout,
      notice,
      clearNotice,
    }),
    [session, login, register, logout, notice, clearNotice]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth() must be used inside <AuthProvider>');
  }
  return context;
}
