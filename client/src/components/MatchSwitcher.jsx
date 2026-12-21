export default function MatchSwitcher({ matches, activeMatchId, onSelect }) {
  if (!matches || matches.length <= 1) return null;

  return (
    <section aria-label="Live matches" className="overflow-x-auto no-scrollbar pb-1">
      <div className="flex gap-2.5 min-w-max" role="tablist" aria-label="Select a live match">
        {matches.map((m) => {
          const active = m.id === activeMatchId;
          const sc = m.scorecard;
          return (
            <button
              key={m.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onSelect(m.id)}
              className={`group flex flex-col gap-1 rounded-2xl border px-3.5 py-2.5 text-left transition-all cursor-pointer min-w-[185px] backdrop-blur-md ${
                active
                  ? 'border-amber-400/80 bg-gradient-to-br from-amber-500/20 via-slate-950/85 to-emerald-500/15 shadow-lg shadow-amber-500/15'
                  : 'border-slate-700/65 bg-slate-950/60 hover:border-slate-500 hover:bg-slate-900/75'
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-[10px]">
                <span className="inline-flex items-center gap-1 font-black uppercase tracking-wider text-rose-400">
                  <span className="h-1.5 w-1.5 rounded-full bg-rose-500 animate-pulse" aria-hidden="true" />
                  {m.format}
                </span>
                <span className="font-mono text-slate-400 truncate max-w-[100px]">
                  {m.shortTitle}
                </span>
              </div>

              {sc ? (
                <div className="flex items-center justify-between gap-3 tabular-nums">
                  <div className="flex items-center gap-1.5">
                    <span
                      className="inline-flex h-5 w-5 items-center justify-center rounded-full text-[9px] font-black text-slate-950"
                      style={{ backgroundColor: sc.battingTeam.color }}
                      aria-hidden="true"
                    >
                      {sc.battingTeam.code.slice(0, 3)}
                    </span>
                    <span className="text-sm font-black text-white">
                      {sc.runs}/{sc.wickets}
                    </span>
                  </div>
                  <span className="text-[11px] font-semibold text-amber-300">
                    {sc.overs} ov
                  </span>
                </div>
              ) : (
                <div className="text-xs font-semibold text-slate-300">{m.shortTitle}</div>
              )}
            </button>
          );
        })}
      </div>
    </section>
  );
}
