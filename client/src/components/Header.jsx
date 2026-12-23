import { Bell, BellOff, LogOut, ShieldCheck, Wifi, WifiOff } from 'lucide-react';
import { CricketBallIcon } from './CricketBrand.jsx';

export default function Header({ user, wsStatus, replayedNotice, wicketAlerts, onToggleWicketAlerts, onLogout }) {
  const isLive = wsStatus === 'live';

  return (
    <header className="sticky top-0 z-30 border-b border-amber-400/15 bg-[#060d18]/80 backdrop-blur-xl">
      <div className="mx-auto flex h-15 max-w-6xl items-center justify-between gap-2 px-3 sm:px-5">
        {/* Cricket Brand */}
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-amber-400/30 bg-slate-950/70 shadow-md shadow-rose-950/30">
            <CricketBallIcon className="h-6 w-6" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 leading-none">
              <span className="text-base font-extrabold tracking-tight text-white">
                Krikbuzz
              </span>
              <span className="rounded bg-gradient-to-r from-rose-500 to-amber-500 px-1.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-slate-950">
                Live
              </span>
            </div>
            <p className="mt-0.5 hidden sm:block text-[10px] font-medium uppercase tracking-[0.14em] text-amber-300/75">
              Stadium Match Centre
            </p>
          </div>
        </div>

        {/* Live Connection Pill + User + Sign Out */}
        <div className="flex items-center gap-2">
          {replayedNotice ? (
            <span
              role="status"
              aria-live="polite"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-amber-400/45 bg-amber-500/20 px-2.5 py-1 text-[11px] font-semibold text-amber-200"
            >
              {replayedNotice}
            </span>
          ) : (
            <span
              role="status"
              aria-live="polite"
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold transition-colors ${
                isLive
                  ? 'border-emerald-400/35 bg-emerald-500/15 text-emerald-300'
                  : 'border-amber-400/35 bg-amber-500/15 text-amber-200'
              }`}
            >
              {isLive ? (
                <>
                  <span className="h-1.5 w-1.5 rounded-full bg-rose-500 animate-pulse" aria-hidden="true" />
                  <Wifi className="h-3 w-3 text-emerald-400" aria-hidden="true" />
                  <span className="hidden xs:inline">LIVE</span>
                </>
              ) : (
                <>
                  <WifiOff className="h-3 w-3" aria-hidden="true" />
                  <span>{wsStatus === 'connecting' ? 'Connecting' : 'Syncing…'}</span>
                </>
              )}
            </span>
          )}

          <button
            type="button"
            onClick={onToggleWicketAlerts}
            title={wicketAlerts ? 'Wicket alerts ON (click to mute)' : 'Enable wicket push alerts'}
            aria-label={wicketAlerts ? 'Disable wicket push alerts' : 'Enable wicket push alerts'}
            aria-pressed={wicketAlerts}
            className={`inline-flex h-8 w-8 items-center justify-center rounded-full border transition-colors cursor-pointer ${
              wicketAlerts
                ? 'border-rose-400/50 bg-rose-500/20 text-rose-300'
                : 'border-slate-700/80 bg-slate-950/75 text-slate-400 hover:border-slate-500 hover:text-white'
            }`}
          >
            {wicketAlerts ? <Bell className="h-3.5 w-3.5" aria-hidden="true" /> : <BellOff className="h-3.5 w-3.5" aria-hidden="true" />}
          </button>

          {user && (
            <div className="flex items-center gap-1.5">
              <div className="flex items-center gap-1.5 rounded-full border border-amber-400/25 bg-slate-950/75 px-3 py-1 text-xs">
                {user.role === 'admin' && (
                  <ShieldCheck className="h-3.5 w-3.5 text-amber-400 shrink-0" aria-label="Admin role" />
                )}
                <span className="max-w-[96px] truncate font-semibold text-slate-100">{user.name}</span>
              </div>
              <button
                type="button"
                onClick={onLogout}
                title="Sign out"
                aria-label="Sign out"
                className="inline-flex h-8 items-center gap-1 rounded-full border border-slate-700/80 bg-slate-950/75 px-2.5 text-[11px] font-semibold text-slate-300 hover:border-rose-400/50 hover:text-rose-200 transition-colors cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Exit</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
