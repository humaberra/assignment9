import { NavLink } from 'react-router';
import { useAuth } from '../AuthContext.jsx';

// Shows who is signed in (email and role) and the log out button.
// Logging out removes the session; ProtectedRoute then shows the login page.
export default function UserBar() {
  const { user, logout } = useAuth();

  return (
    <header className="user-bar">
      <nav>
        <NavLink to="/books">My books</NavLink>
        <NavLink to="/profile">Profile</NavLink>
      </nav>
      <div className="user-info">
        <span>
          Signed in as <strong>{user.email}</strong>{' '}
          <span className={`role role-${user.role}`}>{user.role}</span>
        </span>
        <button type="button" onClick={logout}>
          Log out
        </button>
      </div>
    </header>
  );
}
