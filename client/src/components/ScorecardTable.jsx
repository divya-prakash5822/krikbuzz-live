import { useState } from 'react';

export default function ScorecardTable({ scorecard }) {
  const inningsList = (scorecard?.innings || []).filter((i) => i.ballCount > 0);
  const [selected, setSelected] = useState(null);

  if (inningsList.length === 0) return null;
  const activeInn = inningsList.find((i) => i.innings === selected) || inningsList[inningsList.length - 1];

  return (
    <div className="cricket-card rounded-2xl overflow-hidden">
      <div className="flex items-center justify-between border-b border-slate-700/60 bg-slate-950/45 px-4 py-3">
        <h2 className="text-sm font-extrabold text-white">Full Scorecard</h2>
        {inningsList.length > 1 && (
          <div className="flex gap-1" role="tablist" aria-label="Innings selector">
            {inningsList.map((inn) => (
              <button
                key={inn.innings}
                type="button"
                role="tab"
                aria-selected={activeInn.innings === inn.innings}
                onClick={() => setSelected(inn.innings)}
                className={`rounded-lg px-2.5 py-1 text-xs font-bold transition-colors cursor-pointer ${
                  activeInn.innings === inn.innings
                    ? 'ipl-gold-btn'
                    : 'bg-slate-800/80 text-slate-300 hover:text-white'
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
          <thead className="border-b border-slate-800 bg-slate-950/45 text-[10px] uppercase tracking-wider text-amber-300/80">
            <tr>
              <th className="py-2.5 pl-4 pr-2 font-bold">Batter</th>
              <th className="px-2 py-2.5 text-right font-bold">R</th>
              <th className="px-2 py-2.5 text-right font-bold">B</th>
              <th className="px-2 py-2.5 text-right font-bold">4s</th>
              <th className="px-2 py-2.5 text-right font-bold">6s</th>
              <th className="py-2.5 pl-2 pr-4 text-right font-bold">SR</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60">
            {activeInn.batting.map((b) => (
              <tr key={b.name} className="hover:bg-slate-800/25">
                <td className="py-2.5 pl-4 pr-2">
                  <div className={`font-semibold ${b.isOut ? 'text-slate-300' : 'text-white'}`}>
                    {b.name}{!b.isOut && <span className="text-amber-400 ml-1">★</span>}
                  </div>
                  <div className="text-[10px] text-slate-500">{b.dismissal}</div>
                </td>
                <td className="px-2 py-2.5 text-right font-black text-white">{b.runs}</td>
                <td className="px-2 py-2.5 text-right text-slate-400">{b.balls}</td>
                <td className="px-2 py-2.5 text-right text-emerald-400">{b.fours}</td>
                <td className="px-2 py-2.5 text-right text-sky-400">{b.sixes}</td>
                <td className="py-2.5 pl-2 pr-4 text-right text-slate-200">{b.strikeRate}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Extras footer */}
      <div className="flex items-center justify-between border-t border-slate-800/80 bg-slate-950/50 px-4 py-2 text-xs text-slate-300 tabular-nums">
        <span className="font-semibold text-slate-400">Extras</span>
        <span>
          <strong className="text-amber-300">{activeInn.extras.total}</strong>
          {' '}(WD {activeInn.extras.wide}, NB {activeInn.extras.no_ball}, B {activeInn.extras.bye}, LB {activeInn.extras.leg_bye})
        </span>
      </div>

      {/* Bowling Table */}
      <div className="overflow-x-auto border-t border-slate-800">
        <table className="w-full text-left text-xs tabular-nums">
          <thead className="border-b border-slate-800 bg-slate-950/45 text-[10px] uppercase tracking-wider text-rose-300/85">
            <tr>
              <th className="py-2.5 pl-4 pr-2 font-bold">Bowler</th>
              <th className="px-2 py-2.5 text-right font-bold">O</th>
              <th className="px-2 py-2.5 text-right font-bold">R</th>
              <th className="px-2 py-2.5 text-right font-bold">W</th>
              <th className="py-2.5 pl-2 pr-4 text-right font-bold">Econ</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60">
            {activeInn.bowling.map((bw) => (
              <tr key={bw.name} className="hover:bg-slate-800/25">
                <td className="py-2.5 pl-4 pr-2 font-semibold text-slate-100">{bw.name}</td>
                <td className="px-2 py-2.5 text-right text-slate-300">{bw.overs}</td>
                <td className="px-2 py-2.5 text-right text-slate-300">{bw.runsConceded}</td>
                <td className="px-2 py-2.5 text-right font-black text-rose-400">{bw.wickets}</td>
                <td className="py-2.5 pl-2 pr-4 text-right text-slate-200">{bw.economy.toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
