import { Sparkles } from 'lucide-react';

function chipClass(ball) {
  if (ball.isWicket) return 'bg-gradient-to-br from-rose-500 to-red-700 text-white shadow-sm shadow-rose-600/40';
  if (ball.runsBatter === 6) return 'bg-gradient-to-br from-sky-400 to-blue-600 text-white shadow-sm shadow-blue-600/40';
  if (ball.runsBatter === 4) return 'bg-gradient-to-br from-emerald-400 to-emerald-600 text-slate-950 shadow-sm shadow-emerald-600/35';
  if (ball.extraType) return 'bg-amber-500/20 text-amber-200 border border-amber-400/50';
  if (ball.totalRuns === 0) return 'bg-slate-800/90 text-slate-300';
  return 'bg-slate-700/90 text-white';
}

export default function BallFeed({ balls }) {
  if (!balls || balls.length === 0) {
    return (
      <div className="cricket-card rounded-2xl p-8 text-center">
        <p className="text-sm font-bold text-white">Waiting for the first ball under the lights…</p>
        <p className="mt-1 text-xs text-slate-400">Live deliveries and AI commentary will stream here automatically.</p>
      </div>
    );
  }

  const ordered = [...balls].sort((a, b) => b.seq - a.seq);

  return (
    <div className="cricket-card rounded-2xl overflow-hidden">
      <div className="flex items-center justify-between border-b border-slate-700/60 bg-slate-950/45 px-4 py-3">
        <h2 className="text-sm font-extrabold text-white">Ball-by-Ball Commentary</h2>
        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-bold text-emerald-300">
          <Sparkles className="h-3 w-3" aria-hidden="true" />
          AI grounded
        </span>
      </div>

      <ul className="divide-y divide-slate-800/70 max-h-[540px] overflow-y-auto" aria-label="Ball by ball feed">
        {ordered.map((ball, idx) => (
          <li
            key={ball.seq}
            className={`px-4 py-3.5 transition-colors ${idx === 0 ? 'animate-row-flash bg-amber-400/5' : 'hover:bg-slate-800/30'}`}
          >
            <div className="flex items-start gap-3">
              <div className="flex flex-col items-center shrink-0 pt-0.5 w-11">
                <span className="font-mono text-xs font-bold text-amber-300/90 tabular-nums">
                  {ball.over - 1}.{ball.ballInOver}
                </span>
                <span className={`mt-1.5 inline-flex h-7 min-w-7 items-center justify-center rounded-full px-1.5 text-[11px] font-black tabular-nums ${chipClass(ball)}`}>
                  {ball.outcomeLabel}
                </span>
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                  <span className="font-bold text-white">
                    {ball.bowler} to {ball.batter}
                  </span>
                  <span className="rounded bg-slate-950/70 border border-slate-700/70 px-1.5 py-0.5 text-[10px] font-semibold text-slate-400 tabular-nums">
                    Inn {ball.innings} · #{ball.seq}
                  </span>
                  {ball.commentarySource && ball.commentarySource !== 'pending' && ball.commentarySource !== 'fallback' && (
                    <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold uppercase text-emerald-300">
                      {ball.commentarySource}
                    </span>
                  )}
                </div>
                <p className="mt-1 text-sm leading-relaxed text-slate-200">
                  {ball.commentary || 'Commentary incoming…'}
                </p>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
