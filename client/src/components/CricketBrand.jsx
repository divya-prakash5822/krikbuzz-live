/**
 * Crisp custom SVG cricket ball with diagonal stitched seam.
 */
export function CricketBallIcon({ className = 'h-6 w-6' }) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <radialGradient id="kb-leather" cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#ff5f6d" />
          <stop offset="55%" stopColor="#d92638" />
          <stop offset="100%" stopColor="#7f101d" />
        </radialGradient>
      </defs>
      <circle cx="16" cy="16" r="14" fill="url(#kb-leather)" stroke="#fca5a5" strokeOpacity="0.45" strokeWidth="1" />
      <path
        d="M7.5 6.8C13.8 11.2 18.2 15.8 24.5 25.2"
        stroke="#fef3c7"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeDasharray="2.2 2.2"
      />
      <path
        d="M10.4 4.8C16.7 9.4 20.9 14.1 26.8 23.1"
        stroke="#fffbeb"
        strokeOpacity="0.8"
        strokeWidth="1.1"
        strokeLinecap="round"
        strokeDasharray="1.6 2.6"
      />
      <ellipse cx="11" cy="9.5" rx="3.2" ry="1.8" transform="rotate(-35 11 9.5)" fill="#ffffff" fillOpacity="0.22" />
    </svg>
  );
}

/**
 * Small crossed cricket bats emblem for headers & empty states.
 */
export function PitchBadge({ label = 'IPL T10 LIVE' }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/40 bg-gradient-to-r from-amber-500/20 via-amber-400/15 to-emerald-500/15 px-3 py-1 text-[10px] font-extrabold uppercase tracking-[0.14em] text-amber-200 shadow-sm shadow-amber-500/10">
      <span className="h-1.5 w-1.5 rounded-full bg-rose-500 animate-pulse" aria-hidden="true" />
      {label}
    </span>
  );
}
