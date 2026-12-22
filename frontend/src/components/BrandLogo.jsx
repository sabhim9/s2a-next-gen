export default function BrandLogo({ inverted = false, compact = false }) {
  const titleColor = inverted ? 'text-white' : 'text-navy';
  const subColor = inverted ? 'text-cyanAccent-light' : 'text-ink/70';

  return (
    <div className="inline-flex items-center gap-3 select-none">
      <svg
        width={compact ? 34 : 40}
        height={compact ? 34 : 40}
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect
          width="40"
          height="40"
          rx="10"
          fill={inverted ? '#0E2B70' : '#071A4A'}
        />
        <path
          d="M11 26L20 10L29 26H24.2L20 18.2L15.8 26H11Z"
          fill="#D4A62A"
        />
        <path
          d="M14 29.5H26"
          stroke="#22D3EE"
          strokeWidth="2.8"
          strokeLinecap="round"
        />
        <circle cx="20" cy="11.5" r="2.2" fill="#22D3EE" />
      </svg>
      <div className="leading-tight">
        <span className={`block text-lg font-extrabold tracking-tight ${titleColor}`}>
          S2A <span className="text-gold">Next Gen</span>
        </span>
        {!compact && (
          <span className={`block text-[10px] font-medium uppercase tracking-[0.14em] ${subColor}`}>
            Academic · Research · AI · Labs
          </span>
        )}
      </div>
    </div>
  );
}
