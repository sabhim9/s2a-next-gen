const ROLE_STYLES = {
  student: 'bg-cyanAccent/10 text-cyanAccent-dark border-cyanAccent/30',
  mentor: 'bg-gold/15 text-navy border-gold/40',
  administrator: 'bg-navy text-white border-navy',
};

const STATUS_STYLES = {
  active: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  inactive: 'bg-rose-50 text-rose-800 border-rose-200',
  degraded: 'bg-amber-50 text-amber-800 border-amber-200',
  ok: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  open: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  draft: 'bg-slate-100 text-slate-700 border-slate-200',
  closed: 'bg-amber-50 text-amber-800 border-amber-200',
  archived: 'bg-slate-100 text-slate-600 border-slate-200',
  submitted: 'bg-cyanAccent/10 text-cyanAccent-dark border-cyanAccent/30',
  under_review: 'bg-gold/15 text-navy border-gold/40',
  approved: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  rejected: 'bg-rose-50 text-rose-800 border-rose-200',
  withdrawn: 'bg-slate-100 text-slate-600 border-slate-200',
};

export function RoleBadge({ role }) {
  const style = ROLE_STYLES[role] || ROLE_STYLES.student;
  const label = role ? role.charAt(0).toUpperCase() + role.slice(1) : 'Unknown';
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${style}`}>
      {label}
    </span>
  );
}

export function StatusBadge({ status, label }) {
  const style = STATUS_STYLES[status] || 'bg-slate-100 text-slate-700 border-slate-200';
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${style}`}>
      <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />
      {label || status}
    </span>
  );
}
