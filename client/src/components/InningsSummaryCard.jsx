import { Sparkles, Trophy } from 'lucide-react';

export default function InningsSummaryCard({ summaries }) {
  if (!summaries || summaries.length === 0) return null;

  return (
    <section aria-label="AI innings summary" className="space-y-3">
      {summaries.map((s) => (
        <div
          key={`${s.cycle}-${s.innings}`}
          className="rounded-2xl border border-amber-400/35 bg-gradient-to-br from-amber-500/12 via-slate-950/80 to-emerald-500/10 p-4 backdrop-blur-md shadow-lg shadow-black/30"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
            <div className="flex items-center gap-2">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-400/20 text-amber-300">
                <Trophy className="h-4 w-4" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-xs font-black uppercase tracking-wider text-amber-300">
                  Innings {s.innings} Summary · {s.teamCode} {s.runs}/{s.wickets} ({s.overs})
                </h2>
                <p className="text-[10px] text-slate-400">AI Innings Highlights (3 key moments)</p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-300">
              <Sparkles className="h-3 w-3" aria-hidden="true" />
              {s.source || 'grounded'}
            </span>
          </div>

          <ol className="space-y-2 text-xs leading-relaxed text-slate-200">
            {(s.highlights || []).map((line, i) => (
              <li key={i} className="flex items-start gap-2.5 rounded-xl bg-slate-950/55 px-3 py-2 border border-slate-800/80">
                <span className="mt-0.5 inline-flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full bg-amber-400/20 text-[10px] font-black text-amber-300 tabular-nums">
                  {i + 1}
                </span>
                <span>{line}</span>
              </li>
            ))}
          </ol>
        </div>
      ))}
    </section>
  );
}
