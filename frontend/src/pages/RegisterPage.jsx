import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { UserPlus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import FeedbackAlert from '../components/FeedbackAlert';

export default function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    full_name: '',
    email: '',
    institution: '',
    department: '',
    phone: '',
    password: '',
    password_confirm: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  const handleChange = (e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    if (form.password !== form.password_confirm) {
      setError({ message: 'Passwords do not match.' });
      return;
    }
    setSubmitting(true);
    try {
      await register({
        ...form,
        email: form.email.trim().toLowerCase(),
        full_name: form.full_name.trim(),
      });
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError({ message: err.message || 'Registration failed.', details: err.details });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-xl px-4 py-12 sm:px-6">
      <div className="card">
        <div className="mb-6">
          <p className="text-xs font-bold uppercase tracking-wider text-cyanAccent-dark">
            Student Onboarding
          </p>
          <h1 className="mt-1 text-2xl font-extrabold text-navy">Create your S2A Next Gen account</h1>
          <p className="mt-1 text-sm text-ink/70">
            Self-registered accounts are assigned the <strong>student</strong> role automatically.
            Mentors and administrators are provisioned by an administrator.
          </p>
        </div>

        {error && (
          <div className="mb-5">
            <FeedbackAlert type="error" message={error.message} details={error.details} />
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor="reg-name" className="mb-1.5 block text-sm font-semibold text-navy">
                Full name
              </label>
              <input
                id="reg-name"
                name="full_name"
                type="text"
                autoComplete="name"
                required
                minLength={2}
                value={form.full_name}
                onChange={handleChange}
                placeholder="e.g., Priya Nair"
                className="input-field"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="reg-email" className="mb-1.5 block text-sm font-semibold text-navy">
                Email address
              </label>
              <input
                id="reg-email"
                name="email"
                type="email"
                autoComplete="email"
                required
                value={form.email}
                onChange={handleChange}
                placeholder="priya@university.edu"
                className="input-field"
              />
            </div>

            <div>
              <label htmlFor="reg-institution" className="mb-1.5 block text-sm font-semibold text-navy">
                Institution
              </label>
              <input
                id="reg-institution"
                name="institution"
                type="text"
                value={form.institution}
                onChange={handleChange}
                placeholder="University / College"
                className="input-field"
              />
            </div>

            <div>
              <label htmlFor="reg-department" className="mb-1.5 block text-sm font-semibold text-navy">
                Department
              </label>
              <input
                id="reg-department"
                name="department"
                type="text"
                value={form.department}
                onChange={handleChange}
                placeholder="Computer Science / AI"
                className="input-field"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="reg-phone" className="mb-1.5 block text-sm font-semibold text-navy">
                Phone number <span className="font-normal text-ink/50">(optional)</span>
              </label>
              <input
                id="reg-phone"
                name="phone"
                type="tel"
                value={form.phone}
                onChange={handleChange}
                placeholder="+91 98765 43210"
                className="input-field"
              />
            </div>

            <div>
              <label htmlFor="reg-password" className="mb-1.5 block text-sm font-semibold text-navy">
                Password
              </label>
              <input
                id="reg-password"
                name="password"
                type="password"
                autoComplete="new-password"
                required
                minLength={10}
                value={form.password}
                onChange={handleChange}
                placeholder="Min. 10 characters"
                className="input-field"
              />
            </div>

            <div>
              <label htmlFor="reg-password-confirm" className="mb-1.5 block text-sm font-semibold text-navy">
                Confirm password
              </label>
              <input
                id="reg-password-confirm"
                name="password_confirm"
                type="password"
                autoComplete="new-password"
                required
                minLength={10}
                value={form.password_confirm}
                onChange={handleChange}
                placeholder="Re-enter password"
                className="input-field"
              />
            </div>
          </div>

          <button type="submit" disabled={submitting} className="btn-gold w-full">
            <UserPlus className="h-4 w-4" aria-hidden="true" />
            {submitting ? 'Creating account...' : 'Register as Student'}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-ink/70">
          Already registered?{' '}
          <Link to="/login" className="font-semibold text-navy underline decoration-gold underline-offset-4 hover:text-cyanAccent-dark">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
