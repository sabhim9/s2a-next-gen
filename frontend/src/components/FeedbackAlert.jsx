import { AlertCircle, CheckCircle2, Info } from 'lucide-react';

const STYLES = {
  error: {
    wrap: 'border-rose-200 bg-rose-50 text-rose-900',
    Icon: AlertCircle,
  },
  success: {
    wrap: 'border-emerald-200 bg-emerald-50 text-emerald-900',
    Icon: CheckCircle2,
  },
  info: {
    wrap: 'border-cyanAccent/30 bg-cyanAccent/10 text-navy',
    Icon: Info,
  },
};

export default function FeedbackAlert({ type = 'info', message, details = null }) {
  if (!message) return null;
  const { wrap, Icon } = STYLES[type] || STYLES.info;

  return (
    <div
      role={type === 'error' ? 'alert' : 'status'}
      aria-live={type === 'error' ? 'assertive' : 'polite'}
      className={`flex items-start gap-3 rounded-xl border px-4 py-3 text-sm ${wrap}`}
    >
      <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="font-medium">{message}</p>
        {details && typeof details === 'object' && (
          <ul className="mt-1 list-inside list-disc space-y-0.5 text-xs opacity-90">
            {Object.entries(details).map(([field, msgs]) => (
              <li key={field}>
                <span className="font-semibold">{field}:</span>{' '}
                {Array.isArray(msgs) ? msgs.join(' ') : String(msgs)}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
