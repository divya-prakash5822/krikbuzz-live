import { useState } from 'react';
import { Pause, Play, RotateCcw, ShieldCheck, StepForward } from 'lucide-react';
import { apiRequest } from '../api.js';

export default function AdminControls({ matchId, simulatorRunning, onStatusChange }) {
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');

  async function callSim(body, label) {
    setBusy(true);
    setNote('');
    try {
      const res = await apiRequest(`/api/matches/${matchId}/simulate`, {
        method: 'POST',
        body,
      });
      setNote(`${label} done.`);
      onStatusChange?.(res);
    } catch (err) {
      setNote(`Error: ${err.message}`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      aria-label="Admin simulator controls"
      className="rounded-2xl border border-amber-400/35 bg-gradient-to-r from-amber-500/15 via-slate-950/75 to-amber-500/10 p-4 backdrop-blur-md shadow-lg shadow-black/30"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4.5 w-4.5 text-amber-400" aria-hidden="true" />
          <h2 className="text-sm font-bold text-amber-300">Admin Simulator Controls</h2>
        </div>
        <span className="text-[11px] font-medium text-slate-400">
          Auto-feed: {simulatorRunning ? 'Running (3s)' : 'Paused'}
        </span>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={() => callSim({ action: 'step' }, 'Next ball')}
          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-50 cursor-pointer"
        >
          <StepForward className="h-3.5 w-3.5" aria-hidden="true" />
          Next Ball
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => callSim({ action: 'step', outcome: '6' }, 'Forced 6')}
          className="rounded-lg border border-blue-500/40 bg-blue-500/15 px-3 py-1.5 text-xs font-bold text-blue-300 hover:bg-blue-500/25 disabled:opacity-50 cursor-pointer"
        >
          Force 6
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => callSim({ action: 'step', outcome: 'wicket' }, 'Forced Wicket')}
          className="rounded-lg border border-rose-500/40 bg-rose-500/15 px-3 py-1.5 text-xs font-bold text-rose-300 hover:bg-rose-500/25 disabled:opacity-50 cursor-pointer"
        >
          Force Wicket
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => callSim({ action: simulatorRunning ? 'pause' : 'start' }, simulatorRunning ? 'Paused' : 'Started')}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-700 disabled:opacity-50 cursor-pointer"
        >
          {simulatorRunning ? <Pause className="h-3.5 w-3.5" aria-hidden="true" /> : <Play className="h-3.5 w-3.5" aria-hidden="true" />}
          {simulatorRunning ? 'Pause' : 'Resume'}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => callSim({ action: 'reset' }, 'New cycle')}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-300 hover:text-white disabled:opacity-50 cursor-pointer"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          New Cycle
        </button>
      </div>
      {note && <p className="mt-2 text-[11px] text-amber-200">{note}</p>}
    </section>
  );
}
