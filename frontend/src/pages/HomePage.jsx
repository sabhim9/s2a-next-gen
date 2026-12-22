import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  BookOpen,
  Cpu,
  FlaskConical,
  Lock,
  Microscope,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { StatusBadge } from '../components/StatusBadge';

const PILLARS = [
  {
    title: 'Academic',
    description: 'Structured internships aligned with university milestones, rubrics, and verifiable outcomes.',
    Icon: BookOpen,
    accent: 'text-navy bg-navy/5 border-navy/15',
  },
  {
    title: 'Research',
    description: 'Mentor-guided literature sprints, reproducible experiments, and reviewable research deliverables.',
    Icon: Microscope,
    accent: 'text-cyanAccent-dark bg-cyanAccent/10 border-cyanAccent/25',
  },
  {
    title: 'AI Solutions',
    description: 'Project-based machine learning engineering paired with an integrated AI learning assistant.',
    Icon: Cpu,
    accent: 'text-gold-dark bg-gold/10 border-gold/30',
  },
  {
    title: 'Virtual Labs',
    description: 'Hands-on sandboxed labs with guided steps, automated checks, and persistent team repositories.',
    Icon: FlaskConical,
    accent: 'text-navy bg-cyanAccent/10 border-cyanAccent/20',
  },
];

const WORKFLOW_STEPS = [
  'Register',
  'Apply',
  'Admin Approval',
  'Assigned Tasks',
  'Submit Work',
  'Mentor Evaluation',
  'Revision / Approval',
  'Final Assessment',
  'Certificate Issued',
  'QR Verification',
];

export default function HomePage() {
  const { isAuthenticated, user } = useAuth();
  const [health, setHealth] = useState(null);
  const [healthError, setHealthError] = useState(null);

  useEffect(() => {
    let active = true;
    const base = import.meta.env.VITE_API_BASE_URL || '/api/v1';
    fetch(`${base}/health/`)
      .then(async (res) => {
        const data = await res.json();
        if (active) setHealth(data);
      })
      .catch((err) => {
        if (active) setHealthError(err.message || 'Backend API unreachable.');
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div>
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-navy text-white">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-full bg-cyanAccent/15 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 left-10 h-72 w-72 rounded-full bg-gold/15 blur-3xl"
        />
        <div className="relative mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8 lg:py-24">
          <div className="grid items-center gap-12 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <div className="inline-flex items-center gap-2 rounded-full border border-cyanAccent/35 bg-white/10 px-3.5 py-1.5 text-xs font-semibold tracking-wide text-cyanAccent-light">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                Academic | Research | AI Solutions | Virtual Labs
              </div>
              <h1 className="mt-6 text-4xl font-extrabold tracking-tight sm:text-5xl lg:text-[3.4rem] lg:leading-[1.08]">
                Build Real Skills.{' '}
                <span className="text-gold">Prove Them</span> With Verified Credentials.
              </h1>
              <p className="mt-5 max-w-2xl text-base leading-relaxed text-white/80 sm:text-lg">
                S2A Next Gen connects students, mentors, and administrators across structured
                internships, rubric-evaluated projects, virtual labs, and QR-verifiable certificates
                — backed by Django, DRF, and MongoDB.
              </p>

              <div className="mt-8 flex flex-wrap gap-3">
                <Link to="/programs" className="btn-gold">
                  Explore Internship Programs
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link to="/track" className="inline-flex items-center gap-2 rounded-lg border border-white/25 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-white/10">
                  Track Application
                </Link>
                {isAuthenticated ? (
                  <Link to="/dashboard" className="inline-flex items-center gap-2 rounded-lg border border-cyanAccent/40 bg-white/10 px-5 py-2.5 text-sm font-semibold text-cyanAccent-light transition hover:bg-white/20">
                    {user.role.charAt(0).toUpperCase() + user.role.slice(1)} Dashboard
                  </Link>
                ) : (
                  <Link to="/register" className="inline-flex items-center gap-2 rounded-lg border border-cyanAccent/40 bg-white/10 px-5 py-2.5 text-sm font-semibold text-cyanAccent-light transition hover:bg-white/20">
                    Create Student Account
                  </Link>
                )}
              </div>
            </div>

            {/* Live System Status Card */}
            <div className="lg:col-span-5">
              <div className="rounded-2xl border border-white/15 bg-white/10 p-6 backdrop-blur-md">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-bold uppercase tracking-wider text-gold-light">
                    Phase 1 Platform Status
                  </h2>
                  {health ? (
                    <StatusBadge
                      status={health.status === 'ok' ? 'ok' : 'degraded'}
                      label={health.status === 'ok' ? 'API & DB Online' : 'API Online · DB Offline'}
                    />
                  ) : healthError ? (
                    <StatusBadge status="inactive" label="API Offline" />
                  ) : (
                    <StatusBadge status="degraded" label="Checking..." />
                  )}
                </div>

                <dl className="mt-5 grid grid-cols-2 gap-3 text-xs">
                  <div className="rounded-xl border border-white/10 bg-navy-dark/60 p-3">
                    <dt className="text-white/60">Backend</dt>
                    <dd className="mt-1 font-bold text-white">
                      {health?.stack?.django ? `Django ${health.stack.django}` : 'Django 6.0 + DRF'}
                    </dd>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-navy-dark/60 p-3">
                    <dt className="text-white/60">Database</dt>
                    <dd className="mt-1 font-bold text-white">
                      {health?.stack?.django_mongodb_backend
                        ? `MongoDB (${health.stack.django_mongodb_backend})`
                        : 'django-mongodb-backend'}
                    </dd>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-navy-dark/60 p-3">
                    <dt className="text-white/60">Auth & Security</dt>
                    <dd className="mt-1 font-bold text-cyanAccent-light">JWT + Rotation + RBAC</dd>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-navy-dark/60 p-3">
                    <dt className="text-white/60">Upload Guard</dt>
                    <dd className="mt-1 font-bold text-gold-light">Type, Size & Magic Bytes</dd>
                  </div>
                </dl>

                {healthError && (
                  <p className="mt-4 rounded-lg border border-rose-300/30 bg-rose-950/50 px-3 py-2 text-xs text-rose-100">
                    Start the Django API server on port 8010 to enable live authentication and status checks.
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Four Pillars */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <h2 className="text-2xl font-extrabold tracking-tight text-navy sm:text-3xl">
            Four Integrated Pillars
          </h2>
          <p className="mt-2 text-sm text-ink/75 sm:text-base">
            Every track in S2A Next Gen maps directly to mentored tasks, objective rubrics, and auditable completion records.
          </p>
        </div>

        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {PILLARS.map(({ title, description, Icon, accent }) => (
            <article key={title} className="card flex flex-col">
              <div className={`inline-flex h-11 w-11 items-center justify-center rounded-xl border ${accent}`}>
                <Icon className="h-5 w-5" aria-hidden="true" />
              </div>
              <h3 className="mt-4 text-lg font-bold text-navy">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-ink/75">{description}</p>
            </article>
          ))}
        </div>
      </section>

      {/* End-to-End Core Flow */}
      <section className="border-y border-navy/10 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="text-2xl font-extrabold tracking-tight text-navy sm:text-3xl">
                End-to-End Verified Lifecycle
              </h2>
              <p className="mt-2 text-sm text-ink/75">
                Server-validated transitions from registration through public QR certificate verification.
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-cyanAccent-dark">
              <Award className="h-4 w-4" aria-hidden="true" />
              Phases 1–7 Architecture Ready
            </span>
          </div>

          <ol className="mt-8 grid gap-3 sm:grid-cols-2 md:grid-cols-5">
            {WORKFLOW_STEPS.map((step, index) => (
              <li
                key={step}
                className="flex items-center gap-3 rounded-xl border border-navy/10 bg-surface px-3.5 py-3"
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-navy text-xs font-bold text-gold">
                  {index + 1}
                </span>
                <span className="text-xs font-semibold text-navy">{step}</span>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Role Based Access Control Summary */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid gap-6 md:grid-cols-3">
          <div className="card border-t-4 border-t-cyanAccent">
            <Lock className="h-5 w-5 text-cyanAccent-dark" aria-hidden="true" />
            <h3 className="mt-3 text-lg font-bold text-navy">Student Role</h3>
            <p className="mt-2 text-sm text-ink/75">
              Self-registration is strictly locked to the student role server-side. Build your profile, apply, submit deliverables, and earn certificates.
            </p>
          </div>
          <div className="card border-t-4 border-t-gold">
            <ShieldCheck className="h-5 w-5 text-gold-dark" aria-hidden="true" />
            <h3 className="mt-3 text-lg font-bold text-navy">Mentor Role</h3>
            <p className="mt-2 text-sm text-ink/75">
              View active student rosters, assign prerequisite-chained tasks, evaluate submissions via rubrics, and request revisions or approvals.
            </p>
          </div>
          <div className="card border-t-4 border-t-navy">
            <Award className="h-5 w-5 text-navy" aria-hidden="true" />
            <h3 className="mt-3 text-lg font-bold text-navy">Administrator Role</h3>
            <p className="mt-2 text-sm text-ink/75">
              Full RBAC control over user accounts, role promotion, deactivation safeguards, and immutable authentication audit trails.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
