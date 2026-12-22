import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ExternalLink, SearchCheck } from 'lucide-react';
import { applicationsApi } from '../api/client';
import FeedbackAlert from '../components/FeedbackAlert';
import { StatusBadge } from '../components/StatusBadge';

export default function MyApplicationsPage() {
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await applicationsApi.mine();
      setApplications(data.results || data || []);
    } catch (err) {
      setFeedback({ type: 'error', message: err.message || 'Could not load applications.' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleWithdraw = async (app) => {
    setFeedback(null);
    try {
      await applicationsApi.withdraw(app.id);
      setFeedback({
        type: 'success',
        message: `Application ${app.tracking_code} has been withdrawn.`,
      });
      load();
    } catch (err) {
      setFeedback({ type: 'error', message: err.message || 'Could not withdraw application.' });
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-navy sm:text-3xl">My Applications</h1>
          <p className="mt-1 text-sm text-ink/70">
            Track review decisions, mentor assignments, and reviewer feedback.
          </p>
        </div>
        <Link to="/programs" className="btn-gold">
          Browse Programs
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>

      {feedback && (
        <div className="mt-6">
          <FeedbackAlert type={feedback.type} message={feedback.message} />
        </div>
      )}

      {loading ? (
        <div className="mt-8 space-y-4">
          {[1, 2].map((n) => (
            <div key={n} className="card h-36 animate-pulse bg-white/80" />
          ))}
        </div>
      ) : applications.length === 0 ? (
        <div className="card mt-8 text-center">
          <h2 className="text-lg font-bold text-navy">No applications submitted yet</h2>
          <p className="mt-2 text-sm text-ink/70">
            Explore open internship tracks across Academic, Research, AI Solutions, and Virtual Labs.
          </p>
          <Link to="/programs" className="btn-primary mt-5">
            Explore Programs
          </Link>
        </div>
      ) : (
        <div className="mt-8 space-y-5">
          {applications.map((app) => {
            const canWithdraw = ['submitted', 'under_review'].includes(app.status);
            return (
              <article key={app.id} className="card space-y-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <p className="font-mono text-xs font-bold text-cyanAccent-dark">
                      {app.tracking_code}
                    </p>
                    <h2 className="mt-1 text-xl font-extrabold text-navy">
                      {app.program.title}
                    </h2>
                    <p className="mt-0.5 text-xs text-ink/65">
                      {app.program.pillar_display} · Applied{' '}
                      {new Date(app.created_at).toLocaleDateString()}
                    </p>
                  </div>
                  <StatusBadge status={app.status} label={app.status_display} />
                </div>

                {app.assigned_mentor && (
                  <p className="rounded-lg border border-gold/30 bg-gold/10 px-3 py-2 text-xs text-navy">
                    <strong>Assigned Mentor:</strong> {app.assigned_mentor.full_name} (
                    {app.assigned_mentor.email})
                  </p>
                )}

                {app.reviewer_notes && (
                  <div className="rounded-lg border border-navy/10 bg-surface px-3.5 py-2.5 text-xs text-ink/80">
                    <span className="font-bold text-navy">Reviewer Notes:</span> {app.reviewer_notes}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-3 border-t border-navy/10 pt-3">
                  <Link
                    to={`/track/${app.tracking_code}`}
                    className="btn-outline py-1.5 text-xs"
                  >
                    <SearchCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    Public Tracker
                  </Link>
                  <Link
                    to={`/programs/${app.program.slug}`}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-navy hover:text-cyanAccent-dark"
                  >
                    Program Page <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </Link>
                  {canWithdraw && (
                    <button
                      type="button"
                      onClick={() => handleWithdraw(app)}
                      className="ml-auto rounded-lg border border-rose-200 px-3 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-50"
                    >
                      Withdraw
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
