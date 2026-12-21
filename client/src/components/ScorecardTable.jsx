import { useState } from 'react';

export default function ScorecardTable({ scorecard }) {
  const inningsList = (scorecard?.innings || []).filter((i) => i.ballCount > 0);
  const [selected, setSelected] = useState(null);

  if (inningsList.length === 0) return null;
  const activeInn = inningsList.find((i) => i.innings === selected) || inningsList[inningsList.length - 1];

  return (
    <div className="rounded-2xl border border-slate-800 bg-[#131C2E] overflow-hidden">
      <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
        <h2 className="text-sm font-bold text-white">Full Scorecard</h2>
        {inningsList.length > 1 && (
          <div className="flex gap-1" role="tablist" aria-label="Innings selector">
            {inningsList.map((inn) => (
              <button
                key={inn.innings}
                type="button"
                role="tab"
                aria-selected={activeInn.innings === inn.innings}
                onClick={() => setSelected(inn.innings)}
                className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                  activeInn.innings === inn.innings
                    ? 'bg-emerald-500 text-slate-950'
                    : 'bg-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                {inn.battingTeam.code} ({inn.runs}/{inn.wickets})
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Batting Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs tabular-nums">
          <thead className="border-b border-slate-800 bg-slate-900/50 text-[10px] uppercase tracking-wider text-slate-400">
            <tr>
              <th className="py-2 pl-4 pr-2 font-semibold">Batter</th>
              <th className="px-2 py-2 text-right font-semibold">R</th>
              <th className="px-2 py-2 text-right font-semibold">B</th>
              <th className="px-2 py-2 text-right font-semibold">4s</th>
              <th className="px-2 py-2 text-right font-semibold">6s</th>
              <th className="py-2 pl-2 pr-4 text-right font-semibold">SR</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60">
            {activeInn.batting.map((b) => (
              <tr key={b.name} className="hover:bg-slate-800/20">
                <td className="py-2 pl-4 pr-2">
                  <div className={`font-semibold ${b.isOut ? 'text-slate-300' : 'text-white'}`}>
                    {b.name}{!b.isOut && <span className="text-emerald-400 ml-1">*</span>}
                  </div>
                  <div className="text-[10px] text-slate-500">{b.dismissal}</div>
                </td>
                <td className="px-2 py-2 text-right font-bold text-white">{b.runs}</td>
                <td className="px-2 py-2 text-right text-slate-400">{b.balls}</td>
                <td className="px-2 py-2 text-right text-slate-400">{b.fours}</td>
                <td className="px-2 py-2 text-right text-slate-400">{b.sixes}</td>
                <td className="py-2 pl-2 pr-4 text-right text-slate-300">{b.strikeRate}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Extras footer */}
      <div className="flex items-center justify-between border-t border-slate-800/80 bg-slate-900/40 px-4 py-2 text-xs text-slate-400 tabular-nums">
        <span>Extras</span>
        <span>
          <strong className="text-white">{activeInn.extras.total}</strong>
          {' '}(WD {activeInn.extras.wide}, NB {activeInn.extras.no_ball}, B {activeInn.extras.bye}, LB {activeInn.extras.leg_bye})
        </span>
      </div>

      {/* Bowling Table */}
      <div className="overflow-x-auto border-t border-slate-800">
        <table className="w-full text-left text-xs tabular-nums">
          <thead className="border-b border-slate-800 bg-slate-900/50 text-[10px] uppercase tracking-wider text-slate-400">
            <tr>
              <th className="py-2 pl-4 pr-2 font-semibold">Bowler</th>
              <th className="px-2 py-2 text-right font-semibold">O</th>
              <th className="px-2 py-2 text-right font-semibold">R</th>
              <th className="px-2 py-2 text-right font-semibold">W</th>
              <th className="py-2 pl-2 pr-4 text-right font-semibold">Econ</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60">
            {activeInn.bowling.map((bw) => (
              <tr key={bw.name} className="hover:bg-slate-800/20">
                <td className="py-2 pl-4 pr-2 font-semibold text-slate-200">{bw.name}</td>
                <td className="px-2 py-2 text-right text-slate-300">{bw.overs}</td>
                <td className="px-2 py-2 text-right text-slate-300">{bw.runsConceded}</td>
                <td className="px-2 py-2 text-right font-bold text-rose-400">{bw.wickets}</td>
                <td className="py-2 pl-2 pr-4 text-right text-slate-300">{bw.economy.toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
