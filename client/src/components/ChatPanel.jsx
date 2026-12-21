import { useEffect, useRef, useState } from 'react';
import { MessageSquare, Send, ShieldAlert } from 'lucide-react';
import { apiRequest } from '../api.js';

export default function ChatPanel({ matchId, messages, user, onSent, onRequireAuth }) {
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState(null);
  const endRef = useRef(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length]);

  async function handleSubmit(e) {
    e.preventDefault();
    if (!user) {
      onRequireAuth();
      return;
    }
    const clean = text.trim();
    if (!clean) return;
    setSending(true);
    setError(null);
    try {
      const res = await apiRequest(`/api/matches/${matchId}/chat`, {
        method: 'POST',
        body: { text: clean },
      });
      setText('');
      onSent?.(res.message);
    } catch (err) {
      setError({ status: err.status, message: err.message });
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="flex flex-col rounded-2xl border border-slate-800 bg-[#131C2E] overflow-hidden h-[520px]">
      <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
        <div className="flex items-center gap-2">
          <MessageSquare className="h-4.5 w-4.5 text-emerald-400" aria-hidden="true" />
          <h2 className="text-sm font-bold text-white">Fan Chat</h2>
        </div>
        <span className="text-[10px] font-medium text-slate-400">AI moderated · 5 / 10s</span>
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-2.5" aria-live="polite" aria-label="Chat messages">
        {messages.length === 0 ? (
          <div className="flex h-full items-center justify-center text-center text-xs text-slate-500">
            Quiet stands so far. Start the cheer!
          </div>
        ) : (
          messages.map((m) => {
            const isMine = user && m.userId === user.id;
            return (
              <div key={m.id} className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}>
                <div className="mb-0.5 flex items-center gap-1.5 text-[10px] text-slate-400">
                  <span className={`font-semibold ${isMine ? 'text-emerald-400' : 'text-slate-300'}`}>
                    {isMine ? 'You' : m.userName}
                  </span>
                  <span className="tabular-nums">
                    {new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-xs leading-relaxed break-words ${
                    isMine
                      ? 'bg-emerald-500 text-slate-950 font-medium rounded-tr-sm'
                      : 'bg-slate-800 text-slate-100 rounded-tl-sm'
                  }`}
                >
                  {m.text}
                </div>
              </div>
            );
          })
        )}
        <div ref={endRef} />
      </div>

      <div className="border-t border-slate-800 bg-slate-900/60 p-3 space-y-2">
        {error && (
          <div
            role="alert"
            className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-xs ${
              error.status === 422
                ? 'border-rose-500/40 bg-rose-500/15 text-rose-300'
                : 'border-amber-500/40 bg-amber-500/15 text-amber-300'
            }`}
          >
            <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              <strong>{error.status === 422 ? 'Blocked (422): ' : error.status === 429 ? 'Slow down (429): ' : ''}</strong>
              {error.message}
            </span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex gap-2">
          <label htmlFor="chat-input" className="sr-only">Chat message</label>
          <input
            id="chat-input"
            type="text"
            maxLength={300}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={user ? 'Cheer your team…' : 'Sign in to join fan chat…'}
            className="flex-1 rounded-xl border border-slate-700 bg-slate-950/70 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-emerald-500"
          />
          <button
            type="submit"
            disabled={sending || (!text.trim() && Boolean(user))}
            aria-label="Send message"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500 text-slate-950 hover:bg-emerald-400 disabled:opacity-40 transition-colors cursor-pointer"
          >
            <Send className="h-4 w-4" aria-hidden="true" />
          </button>
        </form>
      </div>
    </div>
  );
}
