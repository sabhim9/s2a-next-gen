import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, Calendar, Clock, Search, Users } from 'lucide-react';
import { programsApi } from '../api/client';
import FeedbackAlert from '../components/FeedbackAlert';
import { StatusBadge } from '../components/StatusBadge';

const PILLARS = [
  { value: '', label: 'All Pillars' },
  { value: 'academic', label: 'Academic' },
  { value: 'research', label: 'Research' },
  { value: 'ai_solutions', label: 'AI Solutions' },
  { value: 'virtual_labs', label: 'Virtual Labs' },
];

export default function ProgramsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [programs, setPrograms] = useState([]);
  const [search, setSearch] = useState(searchParams.get('q') || '');
  const [pillar, setPillar] = useState(searchParams.get('pillar') || '');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const data = await programsApi.list({ pillar, q: search.trim() });
        if (active) setPrograms(Array.isArray(data) ? data : data?.results || []);
      } catch (err) {
        if (active) setError(err.message || 'Unable to load internship programs.');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [pillar, search]);

  const handlePillarChange = (value) => {
    setPillar(value);
    const next = new URLSearchParams(searchParams);
    if (value) next.set('pillar', value);
    else next.delete('pillar');
    setSearchParams(next, { replace: true });
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-cyanAccent-dark">
            Internship Catalog
          </p>
          <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-navy">
            Open S2A Next Gen Programs
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-ink/75">
            Apply to structured tracks spanning Academic, Research, AI Solutions, and Virtual Labs.
            Track your application anytime using your unique reference code.
          </p>
        </div>
        <Link to="/track" className="btn-outline shrink-0">
          Track Existing Application
        </Link>
      </div>

      {/* Filters */}
      <div className="mt-8 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter programs by pillar">
          {PILLARS.map((item) => (
            <button
              key={item.value || 'all'}
              type="button"
              onClick={() => handlePillarChange(item.value)}
              className={`rounded-full border px-4 py-1.5 text-xs font-semibold transition ${
                pillar === item.value
                  ? 'border-navy bg-navy text-white'
                  : 'border-navy/15 bg-white text-navy hover:border-cyanAccent'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="relative w-full lg:w-80">
          <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-ink/40" aria-hidden="true" />
          <label htmlFor="program-search" className="sr-only">Search programs</label>
          <input
            id="program-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search tracks or skills..."
            className="input-field pl-9"
          />
        </div>
      </div>

      {error && (
        <div className="mt-6">
          <FeedbackAlert type="error" message={error} />
        </div>
      )}

      {loading ? (
        <div className="mt-8 grid gap-6 md:grid-cols-2" aria-busy="true">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="card h-56 animate-pulse bg-white/80" />
          ))}
        </div>
      ) : programs.length === 0 && !error ? (
        <div className="card mt-8 text-center">
          <h2 className="text-lg font-bold text-navy">No open programs match your filter</h2>
          <p className="mt-2 text-sm text-ink/70">
            Try clearing your search or selecting &ldquo;All Pillars&rdquo;.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearch('');
              handlePillarChange('');
            }}
            className="btn-outline mt-4"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="mt-8 grid gap-6 md:grid-cols-2">
          {programs.map((program) => (
            <article key={program.id} className="card flex flex-col justify-between transition hover:border-cyanAccent/60">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="rounded-full bg-gold/15 px-3 py-1 text-xs font-bold text-navy">
                    {program.pillar_display}
                  </span>
                  <StatusBadge
                    status={program.is_accepting_applications ? 'open' : 'closed'}
                    label={program.is_accepting_applications ? 'Accepting Applications' : 'Closed'}
                  />
                </div>

                <h2 className="mt-4 text-xl font-extrabold text-navy">{program.title}</h2>
                <p className="mt-2 text-sm leading-relaxed text-ink/75">{program.summary}</p>

                {Array.isArray(program.skills_gained) && program.skills_gained.length > 0 && (
                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {program.skills_gained.slice(0, 5).map((skill) => (
                      <span
                        key={skill}
                        className="rounded-md border border-navy/10 bg-surface px-2.5 py-0.5 text-xs font-medium text-ink/80"
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="mt-6 border-t border-navy/10 pt-4">
                <div className="flex flex-wrap items-center gap-4 text-xs text-ink/65">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5 text-cyanAccent-dark" aria-hidden="true" />
                    {program.duration_weeks} weeks
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Users className="h-3.5 w-3.5 text-cyanAccent-dark" aria-hidden="true" />
                    {program.capacity} seats
                  </span>
                  {program.application_deadline && (
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5 text-gold-dark" aria-hidden="true" />
                      Due {new Date(program.application_deadline).toLocaleDateString()}
                    </span>
                  )}
                </div>

                <div className="mt-4 flex items-center justify-between gap-3">
                  {program.user_application ? (
                    <Link
                      to={`/track/${program.user_application.tracking_code}`}
                      className="text-xs font-bold text-cyanAccent-dark hover:underline"
                    >
                      Applied · Track {program.user_application.tracking_code}
                    </Link>
                  ) : (
                    <span className="text-xs text-ink/50">Rubric-graded · Certificate included</span>
                  )}
                  <Link to={`/programs/${program.slug}`} className="btn-primary py-2 text-xs">
                    View Details
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
