import { useState } from 'react';
import { Bot, Send, ShieldCheck } from 'lucide-react';
import { apiRequest } from '../api.js';

const SUGGESTIONS = [
  'Who is the top scorer?',
  'Who is the best bowler?',
  'How many extras so far?',
  'What is the current run rate?',
  'Who will win the World Cup?',
];

export default function AskPanel({ matchId }) {
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [history, setHistory] = useState([
    {
      role: 'assistant',
      text: "Ask me anything backed by this match's recorded ball-by-ball data — top scorers, wickets, extras, run rates, or recent balls. I refuse to guess anything outside the data.",
      source: 'system',
    },
  ]);

  async function submitQuestion(qText) {
    const clean = qText.trim();
    if (!clean || loading) return;
    setQuestion('');
    setHistory((prev) => [...prev, { role: 'user', text: clean }]);
    setLoading(true);
    try {
      const res = await apiRequest(`/api/matches/${matchId}/ask`, {
        method: 'POST',
        body: { question: clean },
      });
      setHistory((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: res.answer,
          refused: res.refused,
          source: res.source,
        },
      ]);
    } catch (err) {
      setHistory((prev) => [
        ...prev,
        { role: 'assistant', text: err.message || 'Could not answer right now.', error: true },
      ]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col rounded-2xl border border-slate-800 bg-[#131C2E] overflow-hidden h-[520px]">
      <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
        <div className="flex items-center gap-2">
          <Bot className="h-4.5 w-4.5 text-blue-400" aria-hidden="true" />
          <h2 className="text-sm font-bold text-white">Ask the Match</h2>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-400">
          <ShieldCheck className="h-3 w-3" aria-hidden="true" />
          Verified stats only
        </span>
      </div>

      {/* Suggestion chips */}
      <div className="flex gap-1.5 overflow-x-auto border-b border-slate-800/70 px-3 py-2 no-scrollbar">
        {SUGGESTIONS.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => submitQuestion(s)}
            className="shrink-0 rounded-full border border-slate-700 bg-slate-900 px-2.5 py-1 text-[11px] font-medium text-slate-300 hover:border-blue-400/60 hover:text-white transition-colors cursor-pointer"
          >
            {s}
          </button>
        ))}
      </div>

      {/* Transcript */}
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3" aria-live="polite">
        {history.map((item, idx) => (
          <div key={idx} className={`flex flex-col ${item.role === 'user' ? 'items-end' : 'items-start'}`}>
            <div
              className={`max-w-[90%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                item.role === 'user'
                  ? 'bg-blue-500 text-white rounded-tr-sm'
                  : item.refused
                    ? 'border border-amber-500/30 bg-amber-500/10 text-amber-200 rounded-tl-sm'
                    : item.error
                      ? 'border border-rose-500/30 bg-rose-500/10 text-rose-300 rounded-tl-sm'
                      : 'border border-slate-700/80 bg-slate-900/90 text-slate-200 rounded-tl-sm'
              }`}
            >
              {item.text}
            </div>
            {item.role === 'assistant' && item.source && item.source !== 'system' && (
              <span className="mt-1 px-1 text-[10px] text-slate-500">
                {item.refused ? 'Guardrail refusal' : 'Grounded'} · {item.source}
              </span>
            )}
          </div>
        ))}
        {loading && (
          <div className="text-xs text-slate-400 animate-pulse">Checking stored ball-by-ball stats…</div>
        )}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          submitQuestion(question);
        }}
        className="flex gap-2 border-t border-slate-800 bg-slate-900/60 p-3"
      >
        <label htmlFor="ask-input" className="sr-only">Ask a question about the match</label>
        <input
          id="ask-input"
          type="text"
          maxLength={300}
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Ask about scorers, wickets, extras…"
          className="flex-1 rounded-xl border border-slate-700 bg-slate-950/70 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-blue-400"
        />
        <button
          type="submit"
          disabled={loading || !question.trim()}
          aria-label="Ask question"
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-500 text-white hover:bg-blue-400 disabled:opacity-40 transition-colors cursor-pointer"
        >
          <Send className="h-4 w-4" aria-hidden="true" />
        </button>
      </form>
    </div>
  );
}
