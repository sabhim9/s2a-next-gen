import { useCallback, useEffect, useState } from 'react';
import { BookOpen, ClipboardList, Plus, Search } from 'lucide-react';
import { adminApi, applicationsApi, programsApi } from '../api/client';
import FeedbackAlert from '../components/FeedbackAlert';
import { StatusBadge } from '../components/StatusBadge';

export default function AdminApplicationsPage() {
  const [tab, setTab] = useState('applications');
  const [applications, setApplications] = useState([]);
  const [programs, setPrograms] = useState([]);
  const [mentors, setMentors] = useState([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState(null);

  const [newProgram, setNewProgram] = useState({
    title: '',
    pillar: 'ai_solutions',
    summary: '',
    description: '',
    duration_weeks: 8,
    capacity: 50,
    skills_gained: '',
    status: 'open',
  });
  const [creating, setCreating] = useState(false);

  const loadApplications = useCallback(async () => {
    setLoading(true);
    try {
      const [appsData, mentorsData] = await Promise.all([
        applicationsApi.adminList({ q: search.trim(), status: statusFilter }),
        adminApi.listMentors(),
      ]);
      setApplications(appsData.results || appsData || []);
      setMentors(mentorsData.results || mentorsData || []);
    } catch (err) {
      setFeedback({ type: 'error', message: err.message || 'Could not load applications.' });
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter]);

  const loadPrograms = useCallback(async () => {
    setLoading(true);
    try {
      const data = await programsApi.adminList();
      setPrograms(data.results || data || []);
    } catch (err) {
      setFeedback({ type: 'error', message: err.message || 'Could not load programs.' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (tab === 'applications') loadApplications();
    else loadPrograms();
  }, [tab, loadApplications, loadPrograms]);

  const handleReview = async (app, patch) => {
    setFeedback(null);
    try {
      await applicationsApi.adminReview(app.id, patch);
      setFeedback({ type: 'success', message: `Updated ${app.tracking_code}.` });
      loadApplications();
    } catch (err) {
      setFeedback({ type: 'error', message: err.message || 'Update failed.', details: err.details });
    }
  };

  const handleCreateProgram = async (e) => {
    e.preventDefault();
    setCreating(true);
    setFeedback(null);
    try {
      await programsApi.adminCreate({
        ...newProgram,
        duration_weeks: Number(newProgram.duration_weeks),
        capacity: Number(newProgram.capacity),
        skills_gained: newProgram.skills_gained
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      });
      setFeedback({ type: 'success', message: `Created program "${newProgram.title}".` });
      setNewProgram({
        title: '',
        pillar: 'ai_solutions',
        summary: '',
        description: '',
        duration_weeks: 8,
        capacity: 50,
        skills_gained: '',
        status: 'open',
      });
      loadPrograms();
    } catch (err) {
      setFeedback({ type: 'error', message: err.message || 'Could not create program.', details: err.details });
    } finally {
      setCreating(false);
    }
  };

  const handleProgramStatus = async (program, nextStatus) => {
    setFeedback(null);
    try {
      await programsApi.adminUpdate(program.id, { status: nextStatus });
      setFeedback({ type: 'success', message: `"${program.title}" set to ${nextStatus}.` });
      loadPrograms();
    } catch (err) {
      setFeedback({ type: 'error', message: err.message || 'Could not update program.' });
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-navy sm:text-3xl">
            Programs & Applications Review
          </h1>
          <p className="mt-1 text-sm text-ink/70">
            Approve applications, assign active mentors, and publish internship tracks.
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-navy/10 bg-white p-1 shadow-sm" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'applications'}
            onClick={() => setTab('applications')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-semibold transition ${
              tab === 'applications' ? 'bg-navy text-white' : 'text-ink/70 hover:text-navy'
            }`}
          >
            <ClipboardList className="h-4 w-4" aria-hidden="true" />
            Applications
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'programs'}
            onClick={() => setTab('programs')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-semibold transition ${
              tab === 'programs' ? 'bg-navy text-white' : 'text-ink/70 hover:text-navy'
            }`}
          >
            <BookOpen className="h-4 w-4" aria-hidden="true" />
            Programs
          </button>
        </div>
      </div>

      {feedback && (
        <div className="mt-5">
          <FeedbackAlert type={feedback.type} message={feedback.message} details={feedback.details} />
        </div>
      )}

      {tab === 'applications' ? (
        <div className="card mt-6">
          <div className="mb-5 flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-ink/40" aria-hidden="true" />
              <label htmlFor="admin-app-search" className="sr-only">Search applications</label>
              <input
                id="admin-app-search"
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search tracking code, student, or program..."
                className="input-field pl-9"
              />
            </div>
            <label htmlFor="admin-app-status" className="sr-only">Filter by status</label>
            <select
              id="admin-app-status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="input-field sm:w-48"
            >
              <option value="">All statuses</option>
              <option value="submitted">Submitted</option>
              <option value="under_review">Under Review</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
              <option value="withdrawn">Withdrawn</option>
            </select>
          </div>

          {loading ? (
            <p className="py-8 text-center text-sm text-ink/60">Loading applications...</p>
          ) : applications.length === 0 ? (
            <p className="py-8 text-center text-sm text-ink/60">No applications found.</p>
          ) : (
            <div className="space-y-4">
              {applications.map((app) => (
                <article key={app.id} className="rounded-xl border border-navy/10 bg-surface p-4">
                  <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-bold text-cyanAccent-dark">
                          {app.tracking_code}
                        </span>
                        <StatusBadge status={app.status} label={app.status_display} />
                      </div>
                      <h2 className="text-base font-extrabold text-navy">
                        {app.student.full_name}{' '}
                        <span className="font-normal text-ink/65">({app.student.email})</span>
                      </h2>
                      <p className="text-xs font-semibold text-ink/75">{app.program.title}</p>
                      <p className="mt-2 max-w-2xl text-xs leading-relaxed text-ink/75">
                        {app.statement_of_purpose}
                      </p>
                    </div>

                    <div className="flex w-full shrink-0 flex-col gap-2 lg:w-64">
                      <label htmlFor={`status-${app.id}`} className="text-[11px] font-bold uppercase text-ink/60">
                        Decision / Status
                      </label>
                      <select
                        id={`status-${app.id}`}
                        value={app.status}
                        disabled={app.status === 'withdrawn'}
                        onChange={(e) => handleReview(app, { status: e.target.value })}
                        className="input-field py-1.5 text-xs disabled:opacity-50"
                      >
                        <option value="submitted">Submitted</option>
                        <option value="under_review">Under Review</option>
                        <option value="approved">Approved</option>
                        <option value="rejected">Rejected</option>
                        {app.status === 'withdrawn' && <option value="withdrawn">Withdrawn</option>}
                      </select>

                      <label htmlFor={`mentor-${app.id}`} className="text-[11px] font-bold uppercase text-ink/60">
                        Assign Mentor
                      </label>
                      <select
                        id={`mentor-${app.id}`}
                        value={app.assigned_mentor?.id || ''}
                        onChange={(e) =>
                          handleReview(app, { assigned_mentor_id: e.target.value || null })
                        }
                        className="input-field py-1.5 text-xs"
                      >
                        <option value="">Unassigned</option>
                        {mentors.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.full_name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="mt-6 grid gap-6 lg:grid-cols-12">
          <form onSubmit={handleCreateProgram} className="card space-y-3 lg:col-span-5">
            <div className="flex items-center gap-2">
              <Plus className="h-5 w-5 text-gold-dark" aria-hidden="true" />
              <h2 className="text-lg font-bold text-navy">Create Internship Program</h2>
            </div>

            <div>
              <label htmlFor="np-title" className="mb-1 block text-xs font-semibold text-navy">Title</label>
              <input
                id="np-title"
                required
                minLength={4}
                value={newProgram.title}
                onChange={(e) => setNewProgram((p) => ({ ...p, title: e.target.value }))}
                className="input-field py-2 text-xs"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="np-pillar" className="mb-1 block text-xs font-semibold text-navy">Pillar</label>
                <select
                  id="np-pillar"
                  value={newProgram.pillar}
                  onChange={(e) => setNewProgram((p) => ({ ...p, pillar: e.target.value }))}
                  className="input-field py-2 text-xs"
                >
                  <option value="academic">Academic</option>
                  <option value="research">Research</option>
                  <option value="ai_solutions">AI Solutions</option>
                  <option value="virtual_labs">Virtual Labs</option>
                </select>
              </div>
              <div>
                <label htmlFor="np-status" className="mb-1 block text-xs font-semibold text-navy">Status</label>
                <select
                  id="np-status"
                  value={newProgram.status}
                  onChange={(e) => setNewProgram((p) => ({ ...p, status: e.target.value }))}
                  className="input-field py-2 text-xs"
                >
                  <option value="open">Open</option>
                  <option value="draft">Draft</option>
                  <option value="closed">Closed</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="np-weeks" className="mb-1 block text-xs font-semibold text-navy">Weeks</label>
                <input
                  id="np-weeks"
                  type="number"
                  min={1}
                  max={52}
                  value={newProgram.duration_weeks}
                  onChange={(e) => setNewProgram((p) => ({ ...p, duration_weeks: e.target.value }))}
                  className="input-field py-2 text-xs"
                />
              </div>
              <div>
                <label htmlFor="np-cap" className="mb-1 block text-xs font-semibold text-navy">Capacity</label>
                <input
                  id="np-cap"
                  type="number"
                  min={1}
                  max={5000}
                  value={newProgram.capacity}
                  onChange={(e) => setNewProgram((p) => ({ ...p, capacity: e.target.value }))}
                  className="input-field py-2 text-xs"
                />
              </div>
            </div>

            <div>
              <label htmlFor="np-summary" className="mb-1 block text-xs font-semibold text-navy">Short Summary</label>
              <textarea
                id="np-summary"
                required
                rows={2}
                value={newProgram.summary}
                onChange={(e) => setNewProgram((p) => ({ ...p, summary: e.target.value }))}
                className="input-field py-2 text-xs"
              />
            </div>

            <div>
              <label htmlFor="np-desc" className="mb-1 block text-xs font-semibold text-navy">Full Description</label>
              <textarea
                id="np-desc"
                required
                rows={3}
                value={newProgram.description}
                onChange={(e) => setNewProgram((p) => ({ ...p, description: e.target.value }))}
                className="input-field py-2 text-xs"
              />
            </div>

            <div>
              <label htmlFor="np-skills" className="mb-1 block text-xs font-semibold text-navy">
                Skills <span className="font-normal text-ink/50">(comma-separated)</span>
              </label>
              <input
                id="np-skills"
                value={newProgram.skills_gained}
                onChange={(e) => setNewProgram((p) => ({ ...p, skills_gained: e.target.value }))}
                placeholder="Python, React, Evaluation"
                className="input-field py-2 text-xs"
              />
            </div>

            <button type="submit" disabled={creating} className="btn-gold w-full">
              {creating ? 'Creating...' : 'Publish Program'}
            </button>
          </form>

          <div className="card lg:col-span-7">
            <h2 className="text-lg font-bold text-navy">All Programs ({programs.length})</h2>
            {loading ? (
              <p className="py-8 text-center text-sm text-ink/60">Loading programs...</p>
            ) : programs.length === 0 ? (
              <p className="py-8 text-center text-sm text-ink/60">No programs created yet.</p>
            ) : (
              <div className="mt-4 space-y-3">
                {programs.map((prog) => (
                  <div
                    key={prog.id}
                    className="flex flex-col gap-3 rounded-xl border border-navy/10 bg-surface p-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-cyanAccent-dark">
                          {prog.pillar_display}
                        </span>
                        <StatusBadge status={prog.status} label={prog.status_display} />
                      </div>
                      <p className="mt-1 font-bold text-navy">{prog.title}</p>
                      <p className="text-xs text-ink/65">
                        {prog.duration_weeks} weeks · {prog.capacity} seats
                      </p>
                    </div>
                    <select
                      aria-label={`Status for ${prog.title}`}
                      value={prog.status}
                      onChange={(e) => handleProgramStatus(prog, e.target.value)}
                      className="rounded-lg border border-navy/15 bg-white px-2.5 py-1.5 text-xs font-semibold text-navy"
                    >
                      <option value="open">Open</option>
                      <option value="draft">Draft</option>
                      <option value="closed">Closed</option>
                      <option value="archived">Archived</option>
                    </select>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
