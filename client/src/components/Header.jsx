import { LogIn, LogOut, Radio, ShieldCheck, Wifi, WifiOff } from 'lucide-react';

export default function Header({ user, wsStatus, replayedNotice, onOpenAuth, onLogout }) {
  const isLive = wsStatus === 'live';

  return (
    <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-[#0B1220]/95 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-2 px-3 sm:px-5">
        {/* Brand */}
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500 text-slate-950 shadow-sm shadow-emerald-500/20">
            <Radio className="h-4.5 w-4.5 stroke-[2.5]" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-base font-extrabold tracking-tight text-white">
                Krikbuzz
              </span>
              <span className="rounded bg-rose-500/15 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-rose-400 border border-rose-500/30">
                Live
              </span>
            </div>
          </div>
        </div>

        {/* Center/Right Live Connection Pill + Auth */}
        <div className="flex items-center gap-2">
          {replayedNotice ? (
            <span
              role="status"
              aria-live="polite"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-amber-500/40 bg-amber-500/15 px-2.5 py-1 text-[11px] font-semibold text-amber-300"
            >
              {replayedNotice}
            </span>
          ) : (
            <span
              role="status"
              aria-live="polite"
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                isLive
                  ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400'
                  : 'border-amber-500/30 bg-amber-500/10 text-amber-300'
              }`}
            >
              {isLive ? (
                <>
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" aria-hidden="true" />
                  <Wifi className="h-3 w-3" aria-hidden="true" />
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

          {user ? (
            <div className="flex items-center gap-1.5">
              <div className="flex items-center gap-1.5 rounded-full border border-slate-700 bg-slate-900/90 px-2.5 py-1 text-xs">
                {user.role === 'admin' && (
                  <ShieldCheck className="h-3.5 w-3.5 text-amber-400 shrink-0" aria-label="Admin role" />
                )}
                <span className="max-w-[92px] truncate font-medium text-slate-200">{user.name}</span>
              </div>
              <button
                type="button"
                onClick={onLogout}
                title="Sign out"
                aria-label="Sign out"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-slate-700/80 bg-slate-900 text-slate-400 hover:border-slate-600 hover:text-white transition-colors"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onOpenAuth}
              className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500 px-3.5 py-1.5 text-xs font-bold text-slate-950 hover:bg-emerald-400 transition-colors cursor-pointer"
            >
              <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Sign in</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
