import { useCallback, useEffect, useState } from 'react';
import { History, Search, ShieldCheck, Users } from 'lucide-react';
import { adminApi } from '../api/client';
import { useAuth } from '../context/AuthContext';
import FeedbackAlert from '../components/FeedbackAlert';
import { RoleBadge, StatusBadge } from '../components/StatusBadge';

export default function AdminUsersPage() {
  const { user: currentUser } = useAuth();
  const [tab, setTab] = useState('users');
  const [users, setUsers] = useState([]);
  const [logs, setLogs] = useState([]);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState(null);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const data = await adminApi.listUsers({ q: search.trim(), role: roleFilter });
      setUsers(data.results || data || []);
    } catch (err) {
      setFeedback({ type: 'error', message: err.message || 'Could not load users.' });
    } finally {
      setLoading(false);
    }
  }, [search, roleFilter]);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    try {
      const data = await adminApi.listAuditLogs();
      setLogs(data.results || data || []);
    } catch (err) {
      setFeedback({ type: 'error', message: err.message || 'Could not load audit logs.' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (tab === 'users') loadUsers();
    else loadLogs();
  }, [tab, loadUsers, loadLogs]);

  const handleUpdate = async (target, patch) => {
    setFeedback(null);
    try {
      await adminApi.updateUser(target.id, patch);
      setFeedback({ type: 'success', message: `Updated ${target.email}.` });
      loadUsers();
    } catch (err) {
      setFeedback({ type: 'error', message: err.message || 'Update failed.', details: err.details });
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-6 w-6 text-gold-dark" aria-hidden="true" />
            <h1 className="text-2xl font-extrabold text-navy sm:text-3xl">Users & RBAC Console</h1>
          </div>
          <p className="mt-1 text-sm text-ink/70">
            Manage roles, account access, and immutable authentication audit logs.
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-navy/10 bg-white p-1 shadow-sm" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'users'}
            onClick={() => setTab('users')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-semibold transition ${
              tab === 'users' ? 'bg-navy text-white' : 'text-ink/70 hover:text-navy'
            }`}
          >
            <Users className="h-4 w-4" aria-hidden="true" />
            Users
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'audit'}
            onClick={() => setTab('audit')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-semibold transition ${
              tab === 'audit' ? 'bg-navy text-white' : 'text-ink/70 hover:text-navy'
            }`}
          >
            <History className="h-4 w-4" aria-hidden="true" />
            Audit Logs
          </button>
        </div>
      </div>

      {feedback && (
        <div className="mt-5">
          <FeedbackAlert type={feedback.type} message={feedback.message} details={feedback.details} />
        </div>
      )}

      {tab === 'users' ? (
        <div className="card mt-6">
          <div className="mb-5 flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-ink/40" aria-hidden="true" />
              <label htmlFor="admin-user-search" className="sr-only">Search users</label>
              <input
                id="admin-user-search"
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by name, email, or institution..."
                className="input-field pl-9"
              />
            </div>
            <label htmlFor="admin-role-filter" className="sr-only">Filter by role</label>
            <select
              id="admin-role-filter"
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="input-field sm:w-48"
            >
              <option value="">All roles</option>
              <option value="student">Student</option>
              <option value="mentor">Mentor</option>
              <option value="administrator">Administrator</option>
            </select>
          </div>

          {loading ? (
            <p className="py-8 text-center text-sm text-ink/60">Loading directory...</p>
          ) : users.length === 0 ? (
            <p className="py-8 text-center text-sm text-ink/60">No matching users found.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-navy/10 text-left text-sm">
                <thead>
                  <tr className="text-xs font-bold uppercase tracking-wider text-ink/60">
                    <th className="py-3 pr-4">User</th>
                    <th className="py-3 pr-4">Role</th>
                    <th className="py-3 pr-4">Status</th>
                    <th className="py-3 pr-4">Assign Role</th>
                    <th className="py-3">Access</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-navy/5">
                  {users.map((u) => {
                    const isSelf = u.id === currentUser.id;
                    return (
                      <tr key={u.id}>
                        <td className="py-3 pr-4">
                          <p className="font-semibold text-navy">
                            {u.full_name} {isSelf && <span className="text-xs text-cyanAccent-dark">(You)</span>}
                          </p>
                          <p className="text-xs text-ink/65">{u.email}</p>
                        </td>
                        <td className="py-3 pr-4">
                          <RoleBadge role={u.role} />
                        </td>
                        <td className="py-3 pr-4">
                          <StatusBadge
                            status={u.is_active ? 'active' : 'inactive'}
                            label={u.is_active ? 'Active' : 'Suspended'}
                          />
                        </td>
                        <td className="py-3 pr-4">
                          <label htmlFor={`role-${u.id}`} className="sr-only">
                            Role for {u.email}
                          </label>
                          <select
                            id={`role-${u.id}`}
                            value={u.role}
                            disabled={isSelf}
                            onChange={(e) => handleUpdate(u, { role: e.target.value })}
                            className="rounded-lg border border-navy/15 bg-white px-2.5 py-1.5 text-xs font-semibold text-navy disabled:opacity-50"
                          >
                            <option value="student">Student</option>
                            <option value="mentor">Mentor</option>
                            <option value="administrator">Administrator</option>
                          </select>
                        </td>
                        <td className="py-3">
                          <button
                            type="button"
                            disabled={isSelf}
                            onClick={() => handleUpdate(u, { is_active: !u.is_active })}
                            className="rounded-lg border border-navy/20 px-3 py-1.5 text-xs font-semibold text-navy transition hover:border-cyanAccent disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            {u.is_active ? 'Deactivate' : 'Activate'}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        <div className="card mt-6">
          {loading ? (
            <p className="py-8 text-center text-sm text-ink/60">Loading audit events...</p>
          ) : logs.length === 0 ? (
            <p className="py-8 text-center text-sm text-ink/60">No audit events recorded yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-navy/10 text-left text-sm">
                <thead>
                  <tr className="text-xs font-bold uppercase tracking-wider text-ink/60">
                    <th className="py-3 pr-4">Action</th>
                    <th className="py-3 pr-4">Actor</th>
                    <th className="py-3 pr-4">Target</th>
                    <th className="py-3 pr-4">IP</th>
                    <th className="py-3">Timestamp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-navy/5">
                  {logs.map((entry) => (
                    <tr key={entry.id}>
                      <td className="py-3 pr-4 font-mono text-xs font-semibold text-navy">{entry.action}</td>
                      <td className="py-3 pr-4 text-ink/75">{entry.actor_email || '—'}</td>
                      <td className="py-3 pr-4 text-ink/75">{entry.target_email || '—'}</td>
                      <td className="py-3 pr-4 font-mono text-xs text-ink/65">{entry.ip_address || '—'}</td>
                      <td className="py-3 text-xs text-ink/65">
                        {new Date(entry.created_at).toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
