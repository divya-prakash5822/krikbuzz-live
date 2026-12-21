import { useState } from 'react';
import { CheckCircle2, Lock, Target, Trophy } from 'lucide-react';
import { apiRequest } from '../api.js';

const BUCKETS = [
  { id: '0-5', label: '0–5', hint: 'Tight over' },
  { id: '6-10', label: '6–10', hint: 'Steady' },
  { id: '11+', label: '11+', hint: 'Big over!' },
];

export default function PredictionsPanel({
  matchId,
  scorecard,
  user,
  myPredictions,
  leaderboard,
  onPredicted,
  onRequireAuth,
}) {
  const [selectedBucket, setSelectedBucket] = useState('6-10');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState(null); // { type: 'ok' | 'err', text }

  const next = scorecard?.nextPrediction;
  const alreadyPredicted = next
    ? myPredictions.find((p) => p.innings === next.innings && p.over === next.over)
    : null;

  async function handleSubmit(e) {
    e.preventDefault();
    if (!user) {
      onRequireAuth();
      return;
    }
    if (!next) return;
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await apiRequest(`/api/matches/${matchId}/predictions`, {
        method: 'POST',
        body: {
          innings: next.innings,
          over: next.over,
          bucket: selectedBucket,
        },
      });
      setFeedback({ type: 'ok', text: `Locked in ${res.prediction.bucket} for Over ${next.over}!` });
      onPredicted?.(res.prediction);
    } catch (err) {
      setFeedback({ type: 'err', text: err.message });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-4">
      {/* Prediction Card */}
      <div className="rounded-2xl border border-slate-800 bg-[#131C2E] p-4">
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            <Target className="h-4.5 w-4.5 text-amber-400" aria-hidden="true" />
            <h2 className="text-sm font-bold text-white">Predict Next Over</h2>
          </div>
          <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-300 border border-amber-500/25">
            +10 exact · +3 adjacent
          </span>
        </div>

        {!next || scorecard?.matchCompleted ? (
          <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 text-center text-xs text-slate-400">
            <Lock className="mx-auto h-5 w-5 text-slate-500 mb-1.5" aria-hidden="true" />
            Match is wrapping up. Next-over predictions reopen when the next cycle starts!
          </div>
        ) : alreadyPredicted ? (
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-xs">
            <div className="flex items-center gap-2 font-bold text-emerald-300">
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Prediction locked for Innings {next.innings}, Over {next.over}</span>
            </div>
            <p className="mt-1 text-slate-300">
              You picked <strong className="text-white">{alreadyPredicted.bucket} runs</strong>. Results settle automatically once the 6th legal ball is bowled.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3">
            <p className="text-xs text-slate-400">
              How many total runs will be scored in <strong className="text-white">Innings {next.innings}, Over {next.over}</strong>? Locks when the over starts.
            </p>

            <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Runs bucket">
              {BUCKETS.map((b) => {
                const active = selectedBucket === b.id;
                return (
                  <button
                    key={b.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setSelectedBucket(b.id)}
                    className={`rounded-xl border p-2.5 text-center transition-all cursor-pointer ${
                      active
                        ? 'border-emerald-400 bg-emerald-500/15 text-white ring-1 ring-emerald-400/50'
                        : 'border-slate-700 bg-slate-900/70 text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    <div className="text-base font-extrabold tabular-nums">{b.label}</div>
                    <div className="text-[10px] text-slate-400 mt-0.5">{b.hint}</div>
                  </button>
                );
              })}
            </div>

            {feedback && (
              <div
                role="alert"
                className={`rounded-lg border px-3 py-2 text-xs font-medium ${
                  feedback.type === 'ok'
                    ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                    : 'border-rose-500/30 bg-rose-500/10 text-rose-300'
                }`}
              >
                {feedback.text}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl bg-amber-400 py-2.5 text-xs font-extrabold uppercase tracking-wider text-slate-950 hover:bg-amber-300 disabled:opacity-50 transition-colors cursor-pointer"
            >
              {user
                ? (submitting ? 'Locking in…' : `Lock ${selectedBucket} for Over ${next.over}`)
                : 'Sign in to predict'}
            </button>
          </form>
        )}

        {/* User's recent predictions */}
        {myPredictions.length > 0 && (
          <div className="mt-4 border-t border-slate-800/80 pt-3">
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">
              Your Predictions
            </h3>
            <ul className="space-y-1.5 max-h-40 overflow-y-auto">
              {myPredictions.map((p) => (
                <li
                  key={p.id}
                  className="flex items-center justify-between rounded-lg bg-slate-900/70 px-3 py-2 text-xs tabular-nums"
                >
                  <span className="text-slate-300">
                    Inn {p.innings} · Ov {p.over}: <strong className="text-white">{p.bucket}</strong>
                  </span>
                  {p.status === 'settled' ? (
                    <span
                      className={`font-bold ${
                        p.points === 10
                          ? 'text-emerald-400'
                          : p.points === 3
                            ? 'text-amber-400'
                            : 'text-slate-500'
                      }`}
                    >
                      {p.actualRuns} runs · +{p.points} pts
                    </span>
                  ) : (
                    <span className="text-slate-400">Pending…</span>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* Live Leaderboard */}
      <div className="rounded-2xl border border-slate-800 bg-[#131C2E] overflow-hidden">
        <div className="flex items-center gap-2 border-b border-slate-800 px-4 py-3">
          <Trophy className="h-4.5 w-4.5 text-amber-400" aria-hidden="true" />
          <h2 className="text-sm font-bold text-white">Live Leaderboard</h2>
        </div>

        {!leaderboard || leaderboard.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-400">
            No predictions yet this match. Be the first on the board!
          </div>
        ) : (
          <ol className="divide-y divide-slate-800/70">
            {leaderboard.map((row) => {
              const isMe = user && row.userId === user.id;
              return (
                <li
                  key={row.userId}
                  className={`flex items-center justify-between px-4 py-2.5 text-xs tabular-nums ${
                    isMe ? 'bg-emerald-500/10' : ''
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-extrabold ${
                        row.rank === 1
                          ? 'bg-amber-400 text-slate-950'
                          : row.rank === 2
                            ? 'bg-slate-300 text-slate-950'
                            : row.rank === 3
                              ? 'bg-amber-700 text-white'
                              : 'bg-slate-800 text-slate-400'
                      }`}
                    >
                      {row.rank}
                    </span>
                    <div className="min-w-0">
                      <div className="font-semibold text-white truncate">
                        {row.name}{isMe && <span className="ml-1 text-[10px] text-emerald-400">(you)</span>}
                      </div>
                      <div className="text-[10px] text-slate-400">
                        {row.exactHits} exact · {row.adjacentHits} close · {row.predictions} picks
                      </div>
                    </div>
                  </div>
                  <div className="text-right font-extrabold text-sm text-emerald-400">
                    {row.points} <span className="text-[10px] font-medium text-slate-400">pts</span>
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </div>
    </div>
  );
}
