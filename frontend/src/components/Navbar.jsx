import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';

export default function Navbar() {
  const { user, isAdmin, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <header className="navbar">
      <div className="navbar-inner">
        <NavLink to="/dashboard" className="brand">
          <span className="brand-icon">$</span>
          <span>FinTrack</span>
        </NavLink>

        <nav className="nav-links" aria-label="Main navigation">
          <NavLink to="/dashboard" className="nav-link">
            Dashboard
          </NavLink>
          <NavLink to="/transactions" className="nav-link">
            Transactions
          </NavLink>
          {isAdmin && (
            <NavLink to="/admin/users" className="nav-link">
              Users (Admin)
            </NavLink>
          )}
        </nav>

        <div className="nav-actions">
          {user && (
            <div className="user-pill">
              <span className="hide-sm">{user.name}</span>
              <span className={`badge badge-${user.role}`}>{user.role}</span>
            </div>
          )}

          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={toggleTheme}
            title="Toggle light/dark theme"
          >
            {theme === 'light' ? 'Dark' : 'Light'}
          </button>

          <button type="button" className="btn btn-danger btn-sm" onClick={handleLogout}>
            Logout
          </button>
        </div>
      </div>
    </header>
  );
}
