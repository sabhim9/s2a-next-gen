import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  FileUp,
  Send,
  Users,
} from 'lucide-react';
import { applicationsApi, programsApi } from '../api/client';
import { useAuth } from '../context/AuthContext';
import FeedbackAlert from '../components/FeedbackAlert';
import { StatusBadge } from '../components/StatusBadge';

export default function ProgramDetailPage() {
  const { slug } = useParams();
  const { user, isAuthenticated } = useAuth();

  const [program, setProgram] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [sop, setSop] = useState('');
  const [portfolioUrl, setPortfolioUrl] = useState('');
  const [resumeFile, setResumeFile] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitFeedback, setSubmitFeedback] = useState(null);
  const [createdApp, setCreatedApp] = useState(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    programsApi
      .detail(slug)
      .then((data) => {
        if (active) setProgram(data);
      })
      .catch((err) => {
        if (active) setError(err.message || 'Program not found.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug]);

  const handleApply = async (e) => {
    e.preventDefault();
    setSubmitFeedback(null);
    if (sop.trim().length < 40) {
      setSubmitFeedback({
        type: 'error',
        message: 'Please write at least 40 characters for your statement of purpose.',
      });
      return;
    }

    const formData = new FormData();
    formData.append('program_id', program.id);
    formData.append('statement_of_purpose', sop.trim());
    if (portfolioUrl.trim()) formData.append('portfolio_url', portfolioUrl.trim());
    if (resumeFile) formData.append('resume', resumeFile);

    setSubmitting(true);
    try {
      const app = await applicationsApi.create(formData);
      setCreatedApp(app);
      setProgram((prev) => ({
        ...prev,
        user_application: {
          id: app.id,
          tracking_code: app.tracking_code,
          status: app.status,
          status_display: app.status_display,
        },
      }));
      setSubmitFeedback({
        type: 'success',
        message: `Application submitted! Your tracking code is ${app.tracking_code}.`,
      });
    } catch (err) {
      setSubmitFeedback({
        type: 'error',
        message: err.message || 'Could not submit application.',
        details: err.details,
      });
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-12">
        <div className="card h-64 animate-pulse bg-white/80" />
      </div>
    );
  }

  if (error || !program) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <FeedbackAlert type="error" message={error || 'Program not found.'} />
        <Link to="/programs" className="btn-primary mt-6">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Programs
        </Link>
      </div>
    );
  }

  const rules = program.eligibility_rules || {};

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <Link to="/programs" className="inline-flex items-center gap-1.5 text-sm font-semibold text-navy hover:text-cyanAccent-dark">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        All Internship Programs
      </Link>

      <div className="mt-6 grid gap-8 lg:grid-cols-12">
        {/* Program Overview */}
        <article className="space-y-6 lg:col-span-7">
          <div className="card">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="rounded-full bg-gold/15 px-3 py-1 text-xs font-bold text-navy">
                {program.pillar_display}
              </span>
              <StatusBadge
                status={program.is_accepting_applications ? 'open' : 'closed'}
                label={program.is_accepting_applications ? 'Open for Applications' : 'Closed'}
              />
            </div>

            <h1 className="mt-4 text-3xl font-extrabold text-navy">{program.title}</h1>
            <p className="mt-3 text-base leading-relaxed text-ink/80">{program.summary}</p>
            <p className="mt-4 text-sm leading-relaxed text-ink/75">{program.description}</p>

            <div className="mt-6 grid grid-cols-3 gap-3 rounded-xl border border-navy/10 bg-surface p-4 text-xs">
              <div>
                <span className="flex items-center gap-1 text-ink/60">
                  <Clock className="h-3.5 w-3.5 text-cyanAccent-dark" aria-hidden="true" /> Duration
                </span>
                <p className="mt-1 font-bold text-navy">{program.duration_weeks} weeks</p>
              </div>
              <div>
                <span className="flex items-center gap-1 text-ink/60">
                  <Users className="h-3.5 w-3.5 text-cyanAccent-dark" aria-hidden="true" /> Capacity
                </span>
                <p className="mt-1 font-bold text-navy">{program.capacity} seats</p>
              </div>
              <div>
                <span className="flex items-center gap-1 text-ink/60">
                  <Calendar className="h-3.5 w-3.5 text-gold-dark" aria-hidden="true" /> Deadline
                </span>
                <p className="mt-1 font-bold text-navy">
                  {program.application_deadline
                    ? new Date(program.application_deadline).toLocaleDateString()
                    : 'Rolling'}
                </p>
              </div>
            </div>
          </div>

          <div className="card">
            <h2 className="text-lg font-bold text-navy">Skills & Outcomes</h2>
            <div className="mt-3 flex flex-wrap gap-2">
              {(program.skills_gained || []).map((skill) => (
                <span
                  key={skill}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-cyanAccent/25 bg-cyanAccent/5 px-3 py-1 text-xs font-semibold text-navy"
                >
                  <CheckCircle2 className="h-3.5 w-3.5 text-cyanAccent-dark" aria-hidden="true" />
                  {skill}
                </span>
              ))}
            </div>

            {Object.keys(rules).length > 0 && (
              <>
                <h3 className="mt-6 text-sm font-bold uppercase tracking-wider text-navy">
                  Eligibility Criteria
                </h3>
                <dl className="mt-3 divide-y divide-navy/5 text-sm">
                  {Object.entries(rules).map(([key, val]) => (
                    <div key={key} className="flex flex-col justify-between gap-1 py-2 sm:flex-row">
                      <dt className="font-medium capitalize text-ink/65">{key.replace(/_/g, ' ')}</dt>
                      <dd className="font-semibold text-navy">{String(val)}</dd>
                    </div>
                  ))}
                </dl>
              </>
            )}
          </div>
        </article>

        {/* Application Card */}
        <aside className="lg:col-span-5">
          <div className="card sticky top-24">
            <h2 className="text-xl font-extrabold text-navy">Apply for This Track</h2>

            {submitFeedback && (
              <div className="mt-4">
                <FeedbackAlert
                  type={submitFeedback.type}
                  message={submitFeedback.message}
                  details={submitFeedback.details}
                />
              </div>
            )}

            {createdApp || program.user_application ? (
              <div className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 p-5 text-sm text-emerald-950">
                <p className="font-bold">Application Recorded</p>
                <p className="mt-1 text-xs opacity-85">Save this tracking code to check your status anytime:</p>
                <p className="mt-2 rounded-lg bg-white px-3 py-2 text-center font-mono text-base font-extrabold text-navy shadow-sm">
                  {(createdApp || program.user_application).tracking_code}
                </p>
                <div className="mt-4 flex flex-col gap-2">
                  <Link
                    to={`/track/${(createdApp || program.user_application).tracking_code}`}
                    className="btn-primary w-full text-xs"
                  >
                    Open Status Tracker
                  </Link>
                  <Link to="/applications" className="btn-outline w-full text-xs">
                    Go to My Applications
                  </Link>
                </div>
              </div>
            ) : !program.is_accepting_applications ? (
              <p className="mt-4 text-sm text-ink/75">
                This track is currently closed to new applications. Browse other open programs in the catalog.
              </p>
            ) : !isAuthenticated ? (
              <div className="mt-5 space-y-3">
                <p className="text-sm text-ink/75">
                  Sign in with a student account (or register in under a minute) to submit your application and receive a tracking code.
                </p>
                <Link to="/register" className="btn-gold w-full">
                  Register as Student
                </Link>
                <Link to="/login" state={{ from: { pathname: `/programs/${program.slug}` } }} className="btn-outline w-full">
                  Sign In to Apply
                </Link>
              </div>
            ) : user.role !== 'student' ? (
              <div className="mt-4">
                <FeedbackAlert
                  type="info"
                  message={`You are signed in as ${user.role}. Only student accounts can submit internship applications.`}
                />
              </div>
            ) : (
              <form onSubmit={handleApply} className="mt-5 space-y-4">
                <div>
                  <label htmlFor="app-sop" className="mb-1.5 block text-sm font-semibold text-navy">
                    Statement of Purpose
                  </label>
                  <textarea
                    id="app-sop"
                    required
                    minLength={40}
                    maxLength={3000}
                    rows={5}
                    value={sop}
                    onChange={(e) => setSop(e.target.value)}
                    placeholder="Share your background, relevant projects, and what you aim to achieve in this track (minimum 40 characters)..."
                    className="input-field"
                  />
                </div>

                <div>
                  <label htmlFor="app-portfolio" className="mb-1.5 block text-sm font-semibold text-navy">
                    Portfolio / GitHub URL <span className="font-normal text-ink/50">(optional)</span>
                  </label>
                  <input
                    id="app-portfolio"
                    type="url"
                    value={portfolioUrl}
                    onChange={(e) => setPortfolioUrl(e.target.value)}
                    placeholder="https://github.com/username"
                    className="input-field"
                  />
                </div>

                <div>
                  <label htmlFor="app-resume" className="mb-1.5 block text-sm font-semibold text-navy">
                    Resume <span className="font-normal text-ink/50">(optional · PDF/DOC/DOCX, max 5 MB)</span>
                  </label>
                  <div className="flex items-center gap-2 rounded-lg border border-dashed border-navy/25 bg-surface px-3 py-2.5">
                    <FileUp className="h-4 w-4 shrink-0 text-cyanAccent-dark" aria-hidden="true" />
                    <input
                      id="app-resume"
                      type="file"
                      accept=".pdf,.doc,.docx"
                      onChange={(e) => setResumeFile(e.target.files?.[0] || null)}
                      className="w-full text-xs text-ink file:mr-3 file:rounded-md file:border-0 file:bg-navy file:px-2.5 file:py-1 file:text-xs file:font-semibold file:text-white"
                    />
                  </div>
                </div>

                <button type="submit" disabled={submitting} className="btn-gold w-full">
                  <Send className="h-4 w-4" aria-hidden="true" />
                  {submitting ? 'Submitting...' : 'Submit Application'}
                </button>
              </form>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
