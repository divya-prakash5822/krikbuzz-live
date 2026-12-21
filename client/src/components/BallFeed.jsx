import { Sparkles } from 'lucide-react';

function chipClass(ball) {
  if (ball.isWicket) return 'bg-rose-500 text-white';
  if (ball.runsBatter === 6) return 'bg-blue-500 text-white';
  if (ball.runsBatter === 4) return 'bg-emerald-500 text-slate-950';
  if (ball.extraType) return 'bg-amber-500/20 text-amber-300 border border-amber-500/40';
  if (ball.totalRuns === 0) return 'bg-slate-800 text-slate-300';
  return 'bg-slate-700 text-white';
}

export default function BallFeed({ balls }) {
  if (!balls || balls.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-800 bg-[#131C2E] p-8 text-center">
        <p className="text-sm font-medium text-slate-300">Waiting for the first ball…</p>
        <p className="mt-1 text-xs text-slate-500">Live deliveries and AI commentary will appear here automatically.</p>
      </div>
    );
  }

  const ordered = [...balls].sort((a, b) => b.seq - a.seq);

  return (
    <div className="rounded-2xl border border-slate-800 bg-[#131C2E] overflow-hidden">
      <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
        <h2 className="text-sm font-bold text-white">Ball-by-Ball Commentary</h2>
        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-400">
          <Sparkles className="h-3 w-3" aria-hidden="true" />
          AI grounded
        </span>
      </div>

      <ul className="divide-y divide-slate-800/70 max-h-[540px] overflow-y-auto" aria-label="Ball by ball feed">
        {ordered.map((ball, idx) => (
          <li
            key={ball.seq}
            className={`px-4 py-3 transition-colors ${idx === 0 ? 'animate-row-flash bg-emerald-500/5' : 'hover:bg-slate-800/30'}`}
          >
            <div className="flex items-start gap-3">
              <div className="flex flex-col items-center shrink-0 pt-0.5 w-11">
                <span className="font-mono text-xs font-bold text-slate-400 tabular-nums">
                  {ball.over - 1}.{ball.ballInOver}
                </span>
                <span className={`mt-1.5 inline-flex h-7 min-w-7 items-center justify-center rounded-full px-1.5 text-[11px] font-extrabold tabular-nums ${chipClass(ball)}`}>
                  {ball.outcomeLabel}
                </span>
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                  <span className="font-semibold text-white">
                    {ball.bowler} to {ball.batter}
                  </span>
                  <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-medium text-slate-400 tabular-nums">
                    Inn {ball.innings} · #{ball.seq}
                  </span>
                  {ball.commentarySource && ball.commentarySource !== 'pending' && ball.commentarySource !== 'fallback' && (
                    <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-emerald-400">
                      {ball.commentarySource}
                    </span>
                  )}
                </div>
                <p className="mt-1 text-sm leading-relaxed text-slate-300">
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
