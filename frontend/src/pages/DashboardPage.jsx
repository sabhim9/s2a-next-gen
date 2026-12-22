import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, ShieldCheck, UserCircle2, Users } from 'lucide-react';
import { adminApi, authApi } from '../api/client';
import { useAuth } from '../context/AuthContext';
import FeedbackAlert from '../components/FeedbackAlert';
import { RoleBadge, StatusBadge } from '../components/StatusBadge';

export default function DashboardPage() {
  const { user } = useAuth();
  const [summary, setSummary] = useState(null);
  const [mentees, setMentees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const data = await authApi.dashboardSummary();
        if (!active) return;
        setSummary(data);

        if (user?.role === 'mentor' || user?.role === 'administrator') {
          const roster = await adminApi.mentorStudents();
          if (active) setMentees(roster.results || roster || []);
        }
      } catch (err) {
        if (active) setError(err.message || 'Could not load dashboard summary.');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [user?.role]);

  const metrics = summary?.metrics || {};
  const metricEntries = Object.entries(metrics).map(([key, value]) => ({
    key,
    label: key.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
    value: key.endsWith('_pct') ? `${value}%` : value,
  }));

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-extrabold text-navy sm:text-3xl">
              Welcome back, {user.full_name}
            </h1>
            <RoleBadge role={user.role} />
          </div>
          <p className="mt-1 text-sm text-ink/70">
            {summary?.phase || 'Phase 1 — Foundation, Auth & RBAC'} · {user.email}
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          {user.role === 'student' && (
            <Link to="/applications" className="btn-gold">
              My Applications
            </Link>
          )}
          <Link to="/programs" className="btn-outline">
            Programs
          </Link>
          <Link to="/profile" className="btn-outline">
            <UserCircle2 className="h-4 w-4" aria-hidden="true" />
            Edit Profile
          </Link>
          {user.role === 'administrator' && (
            <>
              <Link to="/admin/applications" className="btn-gold">
                Review Applications
              </Link>
              <Link to="/admin/users" className="btn-primary">
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                Manage Users
              </Link>
            </>
          )}
        </div>
      </div>

      {error && (
        <div className="mt-6">
          <FeedbackAlert type="error" message={error} />
        </div>
      )}

      {loading ? (
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4" aria-busy="true">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="card h-28 animate-pulse bg-white/80" />
          ))}
        </div>
      ) : (
        <>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {metricEntries.map((item) => (
              <div key={item.key} className="card border-l-4 border-l-cyanAccent">
                <p className="text-xs font-semibold uppercase tracking-wider text-ink/60">
                  {item.label}
                </p>
                <p className="mt-2 text-3xl font-extrabold text-navy">{item.value}</p>
              </div>
            ))}
          </div>

          <div className="mt-8 grid gap-6 lg:grid-cols-12">
            <section className="card lg:col-span-7">
              <h2 className="text-lg font-bold text-navy">Your Role Capabilities</h2>
              <p className="mt-1 text-sm text-ink/70">
                Permissions enforced server-side via JWT claims and DRF RBAC classes.
              </p>
              <ul className="mt-5 space-y-3">
                {(summary?.capabilities || []).map((cap) => (
                  <li key={cap} className="flex items-start gap-3 text-sm text-ink">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-cyanAccent-dark" aria-hidden="true" />
                    <span>{cap}</span>
                  </li>
                ))}
              </ul>
            </section>

            <section className="card lg:col-span-5">
              <h2 className="text-lg font-bold text-navy">Account Snapshot</h2>
              <dl className="mt-4 space-y-3 text-sm">
                <div className="flex items-center justify-between border-b border-navy/5 pb-2">
                  <dt className="text-ink/65">Status</dt>
                  <dd>
                    <StatusBadge
                      status={user.is_active ? 'active' : 'inactive'}
                      label={user.is_active ? 'Active' : 'Inactive'}
                    />
                  </dd>
                </div>
                <div className="flex items-center justify-between border-b border-navy/5 pb-2">
                  <dt className="text-ink/65">Institution</dt>
                  <dd className="font-semibold text-navy">{user.institution || 'Not set'}</dd>
                </div>
                <div className="flex items-center justify-between border-b border-navy/5 pb-2">
                  <dt className="text-ink/65">Department</dt>
                  <dd className="font-semibold text-navy">{user.department || 'Not set'}</dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-ink/65">MongoDB ID</dt>
                  <dd className="font-mono text-xs text-ink/80">{user.id}</dd>
                </div>
              </dl>
              <Link
                to="/profile"
                className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-cyanAccent-dark hover:text-navy"
              >
                Update profile & password
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </section>
          </div>

          {(user.role === 'mentor' || user.role === 'administrator') && (
            <section id="students" className="card mt-8">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Users className="h-5 w-5 text-gold-dark" aria-hidden="true" />
                  <h2 className="text-lg font-bold text-navy">Active Student Roster</h2>
                </div>
                <span className="text-xs font-semibold text-ink/60">
                  {mentees.length} active student{mentees.length === 1 ? '' : 's'}
                </span>
              </div>
              {mentees.length === 0 ? (
                <p className="mt-4 text-sm text-ink/70">
                  No students have registered yet. New registrations appear here automatically.
                </p>
              ) : (
                <div className="mt-4 overflow-x-auto">
                  <table className="min-w-full divide-y divide-navy/10 text-left text-sm">
                    <thead>
                      <tr className="text-xs font-bold uppercase tracking-wider text-ink/60">
                        <th className="py-2.5 pr-4">Name</th>
                        <th className="py-2.5 pr-4">Email</th>
                        <th className="py-2.5 pr-4">Institution</th>
                        <th className="py-2.5">Department</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-navy/5">
                      {mentees.map((s) => (
                        <tr key={s.id}>
                          <td className="py-3 pr-4 font-semibold text-navy">{s.full_name}</td>
                          <td className="py-3 pr-4 text-ink/75">{s.email}</td>
                          <td className="py-3 pr-4 text-ink/75">{s.institution || '—'}</td>
                          <td className="py-3 text-ink/75">{s.department || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}
        </>
      )}
    </div>
  );
}
