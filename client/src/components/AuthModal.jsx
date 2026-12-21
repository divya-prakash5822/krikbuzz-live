import { useState } from 'react';
import { X } from 'lucide-react';
import { apiRequest, saveAuthSession } from '../api.js';

export default function AuthModal({ onClose, onSuccess }) {
  const [mode, setMode] = useState('login'); // login | signup
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const path = mode === 'login' ? '/api/auth/login' : '/api/auth/signup';
      const body = mode === 'login' ? { email, password } : { name, email, password };
      const res = await apiRequest(path, { method: 'POST', body, token: '' });
      saveAuthSession(res.token, res.user);
      onSuccess?.(res.user);
      onClose?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div className="w-full max-w-sm rounded-2xl border border-slate-700 bg-[#131C2E] p-5 shadow-2xl">
        <div className="flex items-center justify-between mb-4">
          <h2 id="auth-modal-title" className="text-base font-extrabold text-white">
            {mode === 'login' ? 'Sign in to Krikbuzz Live' : 'Create your fan account'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mb-4 grid grid-cols-2 rounded-xl bg-slate-900 p-1 text-xs font-semibold">
          <button
            type="button"
            onClick={() => { setMode('login'); setError(''); }}
            className={`rounded-lg py-1.5 cursor-pointer ${mode === 'login' ? 'bg-slate-700 text-white' : 'text-slate-400'}`}
          >
            Log in
          </button>
          <button
            type="button"
            onClick={() => { setMode('signup'); setError(''); }}
            className={`rounded-lg py-1.5 cursor-pointer ${mode === 'signup' ? 'bg-slate-700 text-white' : 'text-slate-400'}`}
          >
            Sign up
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          {mode === 'signup' && (
            <div>
              <label htmlFor="auth-name" className="block text-xs font-medium text-slate-300 mb-1">
                Display name
              </label>
              <input
                id="auth-name"
                type="text"
                required
                minLength={2}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Virat Fan"
                className="w-full rounded-xl border border-slate-700 bg-slate-950/70 px-3 py-2 text-sm text-white"
              />
            </div>
          )}

          <div>
            <label htmlFor="auth-email" className="block text-xs font-medium text-slate-300 mb-1">
              Email
            </label>
            <input
              id="auth-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="fan@krikbuzz.live"
              className="w-full rounded-xl border border-slate-700 bg-slate-950/70 px-3 py-2 text-sm text-white"
            />
          </div>

          <div>
            <label htmlFor="auth-password" className="block text-xs font-medium text-slate-300 mb-1">
              Password
            </label>
            <input
              id="auth-password"
              type="password"
              required
              minLength={6}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••"
              className="w-full rounded-xl border border-slate-700 bg-slate-950/70 px-3 py-2 text-sm text-white"
            />
          </div>

          {error && (
            <div role="alert" className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-emerald-500 py-2.5 text-sm font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-50 transition-colors cursor-pointer"
          >
            {submitting ? 'Please wait…' : mode === 'login' ? 'Log in' : 'Create fan account'}
          </button>
        </form>

        {mode === 'login' && (
          <div className="mt-4 rounded-xl border border-slate-800 bg-slate-900/70 p-3 text-[11px] text-slate-400 space-y-1">
            <div className="font-semibold text-slate-300">Quick demo logins:</div>
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[10px]">fan@krikbuzz.live</span>
              <button
                type="button"
                onClick={() => { setEmail('fan@krikbuzz.live'); setPassword('Fan@1234'); }}
                className="text-emerald-400 hover:underline cursor-pointer"
              >
                Fill fan
              </button>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[10px]">admin@krikbuzz.live</span>
              <button
                type="button"
                onClick={() => { setEmail('admin@krikbuzz.live'); setPassword('Admin@1234'); }}
                className="text-amber-400 hover:underline cursor-pointer"
              >
                Fill admin
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
