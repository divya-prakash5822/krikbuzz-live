import { Flame, MapPin } from 'lucide-react';
import { CricketBallIcon } from './CricketBrand.jsx';

function ballBadgeStyle(ball) {
  if (ball.isWicket) return 'bg-gradient-to-br from-rose-500 to-red-700 text-white border-rose-300/60 shadow-md shadow-rose-600/35';
  if (ball.totalRuns >= 6 && !ball.extraType) return 'bg-gradient-to-br from-sky-400 to-blue-600 text-white border-sky-300/60 shadow-md shadow-blue-600/35';
  if (ball.totalRuns === 4 && !ball.extraType) return 'bg-gradient-to-br from-emerald-400 to-emerald-600 text-slate-950 border-emerald-200/70 shadow-md shadow-emerald-600/30';
  if (ball.extraType) return 'bg-amber-500/20 text-amber-200 border-amber-400/50';
  if (ball.totalRuns === 0) return 'bg-slate-800/90 text-slate-300 border-slate-600/70';
  return 'bg-slate-700/85 text-white border-slate-500/60';
}

function TeamCrest({ code, color, active }) {
  return (
    <span
      className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xs font-black tracking-tight text-slate-950 shadow-lg transition-transform ${
        active ? 'ring-2 ring-amber-300/80 ring-offset-2 ring-offset-[#0a1626]' : 'opacity-80'
      }`}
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
      <section className="cricket-card rounded-3xl p-5 animate-pulse" aria-busy="true">
        <div className="h-4 w-48 rounded bg-slate-800 mb-3" />
        <div className="h-12 w-44 rounded bg-slate-800 mb-2" />
        <div className="h-4 w-64 rounded bg-slate-800" />
      </section>
    );
  }

  const inn1 = scorecard.innings?.[0];
  const thisOverBalls = scorecard.thisOver?.balls || [];

  return (
    <section
      aria-label="Live scoreboard"
      className="pitch-turf overflow-hidden rounded-3xl border border-amber-400/25 shadow-2xl shadow-black/50 backdrop-blur-md"
    >
      {/* Broadcast top strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-400/15 bg-slate-950/55 px-4 py-2.5 text-[11px] text-slate-300">
        <div className="flex items-center gap-2 min-w-0">
          <span className="inline-flex items-center gap-1 rounded-md bg-gradient-to-r from-amber-400 to-orange-500 px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-slate-950">
            <Flame className="h-3 w-3" aria-hidden="true" />
            {match.format}
          </span>
          <span className="truncate font-bold text-white">{match.title}</span>
        </div>
        <div className="flex items-center gap-1 shrink-0 text-amber-200/85">
          <MapPin className="h-3 w-3 text-amber-400" aria-hidden="true" />
          <span className="truncate max-w-[180px] sm:max-w-none font-medium">{match.venue}</span>
        </div>
      </div>

      {/* Main score area */}
      <div className="p-4 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="flex items-center gap-3 mb-2.5">
              <TeamCrest code={scorecard.battingTeam.code} color={scorecard.battingTeam.color} active />
              <span className="text-xs font-extrabold uppercase tracking-widest text-amber-300/80">vs</span>
              <TeamCrest code={scorecard.bowlingTeam.code} color={scorecard.bowlingTeam.color} active={false} />
              <div className="ml-1">
                <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-emerald-300">
                  {scorecard.currentInnings === 1 ? '1st Innings · Batting' : '2nd Innings · Run Chase'}
                </div>
                <h1 className="text-base sm:text-lg font-extrabold text-white leading-tight">
                  {scorecard.battingTeam.name}
                </h1>
              </div>
            </div>

            <div className="flex items-baseline gap-3 tabular-nums" aria-live="polite">
              <span className="text-5xl sm:text-6xl font-black tracking-tight text-white drop-shadow-[0_4px_14px_rgba(0,0,0,0.6)]">
                {scorecard.runs}/{scorecard.wickets}
              </span>
              <span className="text-lg sm:text-xl font-bold text-amber-300">
                {scorecard.overs}
                <span className="text-sm font-medium text-slate-400"> / {scorecard.oversPerInnings} ov</span>
              </span>
            </div>

            {scorecard.currentInnings === 2 && inn1 && (
              <div className="mt-1.5 text-xs font-semibold text-slate-300 tabular-nums">
                {inn1.battingTeam.code}: {inn1.runs}/{inn1.wickets} ({inn1.overs}) ·{' '}
                <span className="text-amber-300">Target {scorecard.target}</span>
              </div>
            )}
          </div>

          {/* Rates */}
          <div className="flex items-center gap-5 sm:gap-6 tabular-nums border-t border-slate-700/60 pt-3 sm:border-t-0 sm:pt-0">
            <div className="rounded-xl border border-emerald-400/20 bg-slate-950/55 px-3 py-2 text-center">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">CRR</div>
              <div className="text-xl font-black text-emerald-400">{scorecard.runRate.toFixed(2)}</div>
            </div>
            {scorecard.requiredRunRate !== null && (
              <div className="rounded-xl border border-amber-400/25 bg-slate-950/55 px-3 py-2 text-center">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">RRR</div>
                <div className="text-xl font-black text-amber-400">{scorecard.requiredRunRate.toFixed(2)}</div>
              </div>
            )}
            <div className="ml-auto sm:ml-0 rounded-xl border border-slate-700/70 bg-slate-950/55 px-3 py-2 text-center">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Ball Seq</div>
              <div className="font-mono text-sm font-bold text-slate-200 mt-0.5">#{scorecard.lastSeq}</div>
            </div>
          </div>
        </div>

        {/* Status ribbon (looks like IPL broadcast chase strip) */}
        <div className="mt-4 flex items-center gap-2 rounded-xl border border-amber-400/25 bg-gradient-to-r from-amber-500/15 via-slate-950/65 to-emerald-500/15 px-3.5 py-2 text-xs sm:text-sm font-bold text-amber-200">
          <CricketBallIcon className="h-4 w-4 shrink-0" />
          <span>{scorecard.statusText}</span>
        </div>

        {/* 22-yard pitch strip crease summary */}
        <div className="pitch-strip mt-4 grid grid-cols-1 gap-2 rounded-2xl p-2.5 sm:grid-cols-3 text-xs tabular-nums">
          <div className="flex items-center justify-between rounded-xl border border-emerald-400/35 bg-slate-950/75 px-3 py-2">
            <div className="min-w-0">
              <span className="font-bold text-white truncate block">
                {scorecard.striker.name}<span className="text-amber-400 ml-1">★</span>
              </span>
              <span className="text-[10px] font-medium text-emerald-300/85">Striker · SR {scorecard.striker.strikeRate}</span>
            </div>
            <div className="text-right pl-2">
              <span className="text-base font-black text-white">{scorecard.striker.runs}</span>
              <span className="text-slate-400 ml-1 text-[11px]">({scorecard.striker.balls})</span>
            </div>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-slate-700/70 bg-slate-950/65 px-3 py-2">
            <div className="min-w-0">
              <span className="font-semibold text-slate-200 truncate block">{scorecard.nonStriker.name}</span>
              <span className="text-[10px] text-slate-400">Non-striker · SR {scorecard.nonStriker.strikeRate}</span>
            </div>
            <div className="text-right pl-2">
              <span className="text-base font-bold text-slate-100">{scorecard.nonStriker.runs}</span>
              <span className="text-slate-400 ml-1 text-[11px]">({scorecard.nonStriker.balls})</span>
            </div>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-rose-400/25 bg-slate-950/65 px-3 py-2">
            <div className="min-w-0">
              <span className="font-semibold text-slate-100 truncate block">{scorecard.bowler.name}</span>
              <span className="text-[10px] text-rose-300/85">Bowler · Econ {scorecard.bowler.economy}</span>
            </div>
            <div className="text-right pl-2">
              <span className="text-base font-black text-white">
                {scorecard.bowler.wickets}-{scorecard.bowler.runsConceded}
              </span>
              <span className="text-slate-400 ml-1 text-[11px]">({scorecard.bowler.overs})</span>
            </div>
          </div>
        </div>

        {/* This Over ball chips */}
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-700/60 pt-3.5">
          <span className="text-[11px] font-black uppercase tracking-wider text-amber-300 mr-1">
            Over {scorecard.thisOver?.over || 1}:
          </span>
          {thisOverBalls.length === 0 ? (
            <span className="text-xs text-slate-400">New over starting…</span>
          ) : (
            thisOverBalls.map((b) => (
              <span
                key={b.seq}
                className={`animate-ball-pop inline-flex h-8 min-w-8 items-center justify-center rounded-full border px-2 text-xs font-black tabular-nums ${ballBadgeStyle(b)}`}
              >
                {b.label}
              </span>
            ))
          )}
          {thisOverBalls.length > 0 && (
            <span className="ml-auto rounded-full border border-slate-700/70 bg-slate-950/65 px-2.5 py-0.5 text-xs font-bold text-slate-200 tabular-nums">
              {scorecard.thisOver.runs} run{scorecard.thisOver.runs === 1 ? '' : 's'}
            </span>
          )}
        </div>
      </div>
    </section>
  );
}
