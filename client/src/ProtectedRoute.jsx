import { Navigate, useLocation } from 'react-router';
import { useAuth } from './AuthContext.jsx';

// Wraps every page that needs a session. A visitor without one is sent to
// the login page; the page they asked for is passed along in the navigation
// state, so the login page can send them back there after logging in.
// This only improves the experience: the real protection is on the server.
export default function ProtectedRoute({ children }) {
  const { user } = useAuth();
  const location = useLocation();

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  return children;
}
