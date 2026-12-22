import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { CheckCircle2, Clock, Search, ShieldCheck } from 'lucide-react';
import { applicationsApi } from '../api/client';
import FeedbackAlert from '../components/FeedbackAlert';
import { StatusBadge } from '../components/StatusBadge';

const LIFECYCLE_STEPS = [
  { key: 'submitted', label: 'Submitted' },
  { key: 'under_review', label: 'Under Review' },
  { key: 'approved', label: 'Decision Made' },
];

export default function TrackApplicationPage() {
  const { code: routeCode } = useParams();
  const navigate = useNavigate();

  const [inputCode, setInputCode] = useState(routeCode || '');
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const performLookup = useCallback(async (targetCode) => {
    const trimmed = targetCode.trim().toUpperCase();
    if (!trimmed) return;
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const data = await applicationsApi.track(trimmed);
      setResult(data);
    } catch (err) {
      setError(err.message || 'No application matched that tracking code.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (routeCode) {
      setInputCode(routeCode.toUpperCase());
      performLookup(routeCode);
    }
  }, [routeCode, performLookup]);

  const handleSubmit = (e) => {
    e.preventDefault();
    const normalized = inputCode.trim().toUpperCase();
    if (!normalized) return;
    navigate(`/track/${encodeURIComponent(normalized)}`);
  };

  const activeStepIndex = result
    ? result.status === 'submitted'
      ? 0
      : result.status === 'under_review'
        ? 1
        : 2
    : -1;

  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="text-center">
        <p className="text-xs font-bold uppercase tracking-wider text-cyanAccent-dark">
          Public Status Tracker
        </p>
        <h1 className="mt-1 text-3xl font-extrabold text-navy">Track Your Internship Application</h1>
        <p className="mt-2 text-sm text-ink/75">
          Enter your tracking code (format <code className="font-mono font-semibold">S2A-2026-XXXXXX</code>).
          Personal details like email, phone, and resume are never exposed on this public page.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="card mt-8 flex flex-col gap-3 sm:flex-row">
        <label htmlFor="tracking-code-input" className="sr-only">Application tracking code</label>
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-ink/40" aria-hidden="true" />
          <input
            id="tracking-code-input"
            type="text"
            required
            value={inputCode}
            onChange={(e) => setInputCode(e.target.value.toUpperCase())}
            placeholder="S2A-2026-XXXXXX"
            className="input-field pl-9 font-mono uppercase tracking-wider"
          />
        </div>
        <button type="submit" disabled={loading} className="btn-primary shrink-0">
          {loading ? 'Checking...' : 'Track Status'}
        </button>
      </form>

      {error && (
        <div className="mt-6">
          <FeedbackAlert type="error" message={error} />
        </div>
      )}

      {result && (
        <div className="card mt-6 space-y-6">
          <div className="flex flex-col gap-3 border-b border-navy/10 pb-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-mono text-xs font-bold text-cyanAccent-dark">{result.tracking_code}</p>
              <h2 className="mt-1 text-xl font-extrabold text-navy">{result.program_title}</h2>
              <p className="mt-0.5 text-xs text-ink/65">
                {result.program_pillar} · Applicant: <span className="font-semibold">{result.applicant_initials}</span>
              </p>
            </div>
            <StatusBadge status={result.status} label={result.status_display} />
          </div>

          {/* Progress bar */}
          <ol className="grid grid-cols-3 gap-2">
            {LIFECYCLE_STEPS.map((step, idx) => {
              const reached = idx <= activeStepIndex;
              const finalLabel =
                idx === 2 && ['rejected', 'withdrawn'].includes(result.status)
                  ? result.status_display
                  : step.label;
              return (
                <li
                  key={step.key}
                  className={`flex items-center gap-2 rounded-xl border p-3 text-xs font-semibold ${
                    reached
                      ? 'border-cyanAccent/40 bg-cyanAccent/10 text-navy'
                      : 'border-navy/10 bg-surface text-ink/50'
                  }`}
                >
                  {reached ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-cyanAccent-dark" aria-hidden="true" />
                  ) : (
                    <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
                  )}
                  <span className="truncate">{finalLabel}</span>
                </li>
              );
            })}
          </ol>

          {/* Status Timeline */}
          <div>
            <h3 className="text-sm font-bold uppercase tracking-wider text-navy">Status History</h3>
            <ul className="mt-3 space-y-3 border-l-2 border-navy/10 pl-4">
              {(result.timeline || []).map((event) => (
                <li key={event.id} className="relative">
                  <span
                    aria-hidden="true"
                    className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full bg-gold ring-4 ring-white"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-1">
                    <span className="text-sm font-bold text-navy">{event.to_status_display}</span>
                    <span className="text-xs text-ink/55">
                      {new Date(event.created_at).toLocaleString()}
                    </span>
                  </div>
                  {event.note && <p className="mt-0.5 text-xs text-ink/75">{event.note}</p>}
                </li>
              ))}
            </ul>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-navy/10 pt-4 text-xs text-ink/60">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 text-emerald-600" aria-hidden="true" />
              Privacy-safe view — PII masked
            </span>
            <Link to={`/programs/${result.program_slug}`} className="font-semibold text-navy hover:text-cyanAccent-dark">
              View Program Details →
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
