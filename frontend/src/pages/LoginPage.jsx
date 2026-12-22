import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const DEMO_ACCOUNTS = [
  { label: 'Admin', email: 'admin@finance.com', password: 'Password@123' },
  { label: 'User', email: 'user@finance.com', password: 'Password@123' },
  { label: 'Read-Only', email: 'viewer@finance.com', password: 'Password@123' },
];

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('user@finance.com');
  const [password, setPassword] = useState('Password@123');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login(email, password);
      navigate('/dashboard');
    } catch (err) {
      setError(err.response?.data?.error || 'Login failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemo = (acc) => {
    setEmail(acc.email);
    setPassword(acc.password);
    setError('');
  };

  return (
    <div className="auth-wrapper">
      <div className="card auth-card">
        <div className="brand" style={{ marginBottom: '0.65rem' }}>
          <span className="brand-icon">$</span>
          <span>FinTrack</span>
        </div>
        <h1 style={{ fontSize: '1.4rem', marginBottom: '0.25rem' }}>Welcome Back</h1>
        <p className="page-subtitle" style={{ marginBottom: '1.25rem' }}>
          Sign in to manage your income, expenses, and analytics.
        </p>

        {error && <div className="alert alert-error">{error}</div>}

        <form onSubmit={handleSubmit} style={{ display: 'grid', gap: '0.85rem' }}>
          <div className="form-group">
            <label htmlFor="login-email">Email</label>
            <input
              id="login-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="login-password">Password</label>
            <input
              id="login-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              required
            />
          </div>

          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <p style={{ marginTop: '1rem', fontSize: '0.88rem', textAlign: 'center' }}>
          New here? <Link to="/register">Create an account</Link>
        </p>

        <div className="demo-box">
          <div className="stat-label">Quick-fill demo credentials (password: Password@123)</div>
          <div className="demo-buttons">
            {DEMO_ACCOUNTS.map((acc) => (
              <button
                key={acc.label}
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => fillDemo(acc)}
              >
                {acc.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
