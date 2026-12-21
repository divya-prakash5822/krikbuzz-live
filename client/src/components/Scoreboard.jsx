import { MapPin } from 'lucide-react';

function ballBadgeStyle(ball) {
  if (ball.isWicket) return 'bg-rose-500 text-white border-rose-400';
  if (ball.totalRuns >= 6 && !ball.extraType) return 'bg-blue-500 text-white border-blue-400';
  if (ball.totalRuns === 4 && !ball.extraType) return 'bg-emerald-500 text-slate-950 border-emerald-400';
  if (ball.extraType) return 'bg-amber-500/20 text-amber-300 border-amber-500/40';
  if (ball.totalRuns === 0) return 'bg-slate-800 text-slate-400 border-slate-700';
  return 'bg-slate-700/80 text-slate-100 border-slate-600';
}

function TeamBadge({ code, color }) {
  return (
    <span
      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11px] font-extrabold tracking-tight text-slate-950 shadow-sm"
      style={{ backgroundColor: color || '#64748b' }}
      aria-hidden="true"
    >
      {code}
    </span>
  );
}

export default function Scoreboard({ match, scorecard }) {
  if (!match || !scorecard) {
    return (
      <section className="rounded-2xl border border-slate-800 bg-[#131C2E] p-4 animate-pulse" aria-busy="true">
        <div className="h-4 w-48 rounded bg-slate-800 mb-3" />
        <div className="h-10 w-40 rounded bg-slate-800 mb-2" />
        <div className="h-4 w-64 rounded bg-slate-800" />
      </section>
    );
  }

  const inn1 = scorecard.innings?.[0];
  const thisOverBalls = scorecard.thisOver?.balls || [];

  return (
    <section
      aria-label="Live scoreboard"
      className="overflow-hidden rounded-2xl border border-slate-800 bg-gradient-to-br from-[#131C2E] via-[#11192B] to-[#0F172A] shadow-xl shadow-black/25"
    >
      {/* Top match strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 px-4 py-2.5 text-[11px] text-slate-400">
        <div className="flex items-center gap-2 min-w-0">
          <span className="rounded bg-slate-800 px-1.5 py-0.5 font-bold uppercase tracking-wider text-emerald-400">
            {match.format}
          </span>
          <span className="truncate font-medium text-slate-300">{match.title}</span>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <MapPin className="h-3 w-3 text-slate-500" aria-hidden="true" />
          <span className="truncate max-w-[180px] sm:max-w-none">{match.venue}</span>
        </div>
      </div>

      {/* Main score area */}
      <div className="p-4 sm:p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="flex items-center gap-2.5 mb-2">
              <TeamBadge code={scorecard.battingTeam.code} color={scorecard.battingTeam.color} />
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  {scorecard.currentInnings === 1 ? '1st Innings' : '2nd Innings · Chase'}
                </div>
                <h1 className="text-base font-bold text-white leading-tight">
                  {scorecard.battingTeam.name}
                </h1>
              </div>
            </div>

            <div className="flex items-baseline gap-3 tabular-nums" aria-live="polite">
              <span className="text-4xl sm:text-5xl font-extrabold tracking-tight text-white">
                {scorecard.runs}/{scorecard.wickets}
              </span>
              <span className="text-lg font-semibold text-slate-300">
                ({scorecard.overs} <span className="text-sm text-slate-500">/ {scorecard.oversPerInnings}</span>)
              </span>
            </div>

            {scorecard.currentInnings === 2 && inn1 && (
              <div className="mt-1.5 text-xs font-medium text-slate-400 tabular-nums">
                {inn1.battingTeam.code}: {inn1.runs}/{inn1.wickets} ({inn1.overs}) · Target {scorecard.target}
              </div>
            )}
          </div>

          {/* Rates */}
          <div className="flex items-center gap-4 sm:gap-5 tabular-nums border-t border-slate-800/80 pt-3 sm:border-t-0 sm:pt-0">
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">CRR</div>
              <div className="text-xl font-bold text-emerald-400">{scorecard.runRate.toFixed(2)}</div>
            </div>
            {scorecard.requiredRunRate !== null && (
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">RRR</div>
                <div className="text-xl font-bold text-amber-400">{scorecard.requiredRunRate.toFixed(2)}</div>
              </div>
            )}
            <div className="ml-auto sm:ml-0 text-right sm:text-left">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">Seq</div>
              <div className="font-mono text-sm font-bold text-slate-300">#{scorecard.lastSeq}</div>
            </div>
          </div>
        </div>

        {/* Status banner */}
        <div className="mt-3.5 rounded-lg border border-slate-800 bg-slate-900/70 px-3 py-2 text-xs sm:text-sm font-semibold text-amber-300">
          {scorecard.statusText}
        </div>

        {/* Active crease strip */}
        <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-3 text-xs tabular-nums">
          <div className="flex items-center justify-between rounded-xl border border-emerald-500/25 bg-emerald-500/5 px-3 py-2">
            <div className="min-w-0">
              <span className="font-semibold text-white truncate block">
                {scorecard.striker.name}<span className="text-emerald-400 ml-1">*</span>
              </span>
              <span className="text-[11px] text-slate-400">SR {scorecard.striker.strikeRate}</span>
            </div>
            <div className="text-right pl-2">
              <span className="text-sm font-bold text-white">{scorecard.striker.runs}</span>
              <span className="text-slate-400 ml-1">({scorecard.striker.balls})</span>
            </div>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900/60 px-3 py-2">
            <div className="min-w-0">
              <span className="font-medium text-slate-200 truncate block">{scorecard.nonStriker.name}</span>
              <span className="text-[11px] text-slate-400">SR {scorecard.nonStriker.strikeRate}</span>
            </div>
            <div className="text-right pl-2">
              <span className="text-sm font-bold text-slate-100">{scorecard.nonStriker.runs}</span>
              <span className="text-slate-400 ml-1">({scorecard.nonStriker.balls})</span>
            </div>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900/60 px-3 py-2">
            <div className="min-w-0">
              <span className="font-medium text-slate-200 truncate block">{scorecard.bowler.name}</span>
              <span className="text-[11px] text-slate-400">Econ {scorecard.bowler.economy}</span>
            </div>
            <div className="text-right pl-2">
              <span className="text-sm font-bold text-white">
                {scorecard.bowler.wickets}-{scorecard.bowler.runsConceded}
              </span>
              <span className="text-slate-400 ml-1">({scorecard.bowler.overs})</span>
            </div>
          </div>
        </div>

        {/* This Over chips */}
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-800/80 pt-3">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mr-1">
            Over {scorecard.thisOver?.over || 1}:
          </span>
          {thisOverBalls.length === 0 ? (
            <span className="text-xs text-slate-500">New over starting…</span>
          ) : (
            thisOverBalls.map((b) => (
              <span
                key={b.seq}
                className={`animate-ball-pop inline-flex h-7 min-w-7 items-center justify-center rounded-full border px-2 text-xs font-extrabold tabular-nums ${ballBadgeStyle(b)}`}
              >
                {b.label}
              </span>
            ))
          )}
          {thisOverBalls.length > 0 && (
            <span className="ml-auto text-xs font-semibold text-slate-400 tabular-nums">
              {scorecard.thisOver.runs} run{scorecard.thisOver.runs === 1 ? '' : 's'}
            </span>
          )}
        </div>
      </div>
    </section>
  );
}
