import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { LogIn } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import FeedbackAlert from '../components/FeedbackAlert';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from?.pathname || '/dashboard';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await login({ email: email.trim().toLowerCase(), password });
      navigate(from, { replace: true });
    } catch (err) {
      setError({ message: err.message || 'Unable to sign in.', details: err.details });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto flex max-w-md flex-col px-4 py-16 sm:px-6">
      <div className="card">
        <div className="mb-6">
          <p className="text-xs font-bold uppercase tracking-wider text-cyanAccent-dark">
            S2A Next Gen Portal
          </p>
          <h1 className="mt-1 text-2xl font-extrabold text-navy">Sign in to your account</h1>
          <p className="mt-1 text-sm text-ink/70">
            Access your role-based dashboard for internships, mentorship, or administration.
          </p>
        </div>

        {error && (
          <div className="mb-5">
            <FeedbackAlert type="error" message={error.message} details={error.details} />
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4" noValidate={false}>
          <div>
            <label htmlFor="login-email" className="mb-1.5 block text-sm font-semibold text-navy">
              Email address
            </label>
            <input
              id="login-email"
              name="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@institution.edu"
              className="input-field"
            />
          </div>

          <div>
            <label htmlFor="login-password" className="mb-1.5 block text-sm font-semibold text-navy">
              Password
            </label>
            <input
              id="login-password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className="input-field"
            />
          </div>

          <button type="submit" disabled={submitting} className="btn-primary w-full">
            <LogIn className="h-4 w-4" aria-hidden="true" />
            {submitting ? 'Signing in...' : 'Sign in'}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-ink/70">
          New student?{' '}
          <Link to="/register" className="font-semibold text-navy underline decoration-gold underline-offset-4 hover:text-cyanAccent-dark">
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}
