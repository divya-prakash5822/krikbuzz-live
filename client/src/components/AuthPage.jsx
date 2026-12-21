import { useState } from 'react';
import { Bot, Eye, EyeOff, MessageSquare, Radio, ShieldCheck, Target, Trophy, Zap } from 'lucide-react';
import { apiRequest, saveAuthSession } from '../api.js';
import { CricketBallIcon, PitchBadge } from './CricketBrand.jsx';

const FEATURES = [
  { icon: Zap, label: 'Sub-1s Live Balls', desc: 'Instant WebSocket sync + reconnect replay' },
  { icon: Target, label: 'Over Predictions', desc: 'Pick 0–5, 6–10 or 11+ & climb the board' },
  { icon: MessageSquare, label: 'Moderated Fan Chat', desc: 'Live cheering with AI abuse protection' },
  { icon: Bot, label: 'Grounded Ask AI', desc: 'Verified stats only — zero made-up numbers' },
];

export default function AuthPage({ match, scorecard, onSuccess }) {
  const [mode, setMode] = useState('login'); // login | signup
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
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
    } catch (err) {
      setError(err.message || 'Authentication failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  function fillDemo(role) {
    setMode('login');
    setError('');
    if (role === 'fan') {
      setEmail('fan@krikbuzz.live');
      setPassword('Fan@1234');
    } else {
      setEmail('admin@krikbuzz.live');
      setPassword('Admin@1234');
    }
  }

  return (
    <div className="stadium-bg flex flex-col justify-between">
      {/* Top minimal stadium bar */}
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-amber-400/30 bg-slate-950/60 shadow-lg shadow-rose-900/20 backdrop-blur-md">
            <CricketBallIcon className="h-7 w-7" />
          </div>
          <div>
            <div className="flex items-center gap-1.5 leading-none">
              <span className="text-lg font-extrabold tracking-tight text-white">Krikbuzz</span>
              <span className="rounded bg-gradient-to-r from-rose-500 to-amber-500 px-1.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-slate-950">
                Live
              </span>
            </div>
            <p className="mt-0.5 text-[10px] font-medium uppercase tracking-[0.14em] text-amber-300/80">
              Match Centre · AI Arena
            </p>
          </div>
        </div>

        <PitchBadge label={match?.format ? `${match.format} Stadium Live` : 'Stadium Live'} />
      </header>

      {/* Main Split Hero: Stadium Broadcast Left + Login/Signup Card Right */}
      <main className="mx-auto grid w-full max-w-6xl flex-1 grid-cols-1 items-center gap-8 px-4 py-4 sm:px-6 lg:grid-cols-12 lg:gap-10 lg:py-8">
        {/* Left: IPL Broadcast Showcase */}
        <section className="lg:col-span-7 space-y-6 text-center lg:text-left">
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-300 backdrop-blur-md">
            <Radio className="h-3.5 w-3.5 text-rose-400 animate-pulse" aria-hidden="true" />
            <span>Wankhede Floodlights · Live Match Happening Now</span>
          </div>

          <h1 className="text-4xl font-black tracking-tight text-white sm:text-5xl lg:text-[54px] lg:leading-[1.06]">
            Every Ball. Every Roar.{' '}
            <span className="bg-gradient-to-r from-amber-300 via-yellow-400 to-emerald-400 bg-clip-text text-transparent">
              Under One Second.
            </span>
          </h1>

          <p className="mx-auto max-w-xl text-sm leading-relaxed text-slate-300 sm:text-base lg:mx-0">
            Step into the stadium match centre built for T20 nights — ball-by-ball AI commentary, live over-run predictions, moderated fan chat, and verified match Q&A.
          </p>

          {/* Live match teaser pill */}
          {match && scorecard && (
            <div className="pitch-turf mx-auto max-w-lg rounded-2xl border border-amber-400/30 p-3.5 text-left shadow-xl shadow-black/40 backdrop-blur-md lg:mx-0">
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="inline-flex items-center gap-1.5 font-bold uppercase tracking-wider text-rose-400">
                  <span className="h-2 w-2 rounded-full bg-rose-500 animate-pulse" aria-hidden="true" />
                  Live Now · {match.shortTitle}
                </span>
                <span className="font-mono text-[10px] font-semibold text-amber-300/90 tabular-nums">
                  {match.venue}
                </span>
              </div>
              <div className="mt-2 flex items-baseline justify-between gap-3 tabular-nums">
                <div className="flex items-center gap-2.5">
                  <span
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[11px] font-black text-slate-950 shadow"
                    style={{ backgroundColor: scorecard.battingTeam.color }}
                  >
                    {scorecard.battingTeam.code}
                  </span>
                  <div>
                    <div className="text-2xl font-black text-white leading-none">
                      {scorecard.runs}/{scorecard.wickets}
                      <span className="ml-2 text-sm font-semibold text-slate-300">
                        ({scorecard.overs})
                      </span>
                    </div>
                    <div className="mt-1 text-[11px] font-medium text-amber-200">
                      {scorecard.statusText}
                    </div>
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-[10px] uppercase tracking-wider text-slate-400">CRR</div>
                  <div className="text-lg font-extrabold text-emerald-400">{scorecard.runRate.toFixed(2)}</div>
                </div>
              </div>
            </div>
          )}

          {/* Feature grid */}
          <div className="grid grid-cols-2 gap-3 pt-1 text-left max-w-xl mx-auto lg:mx-0">
            {FEATURES.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.label}
                  className="rounded-xl border border-slate-700/60 bg-slate-950/55 p-3 backdrop-blur-md hover:border-amber-400/35 transition-colors"
                >
                  <Icon className="h-4 w-4 text-amber-400 mb-1.5" aria-hidden="true" />
                  <div className="text-xs font-bold text-white">{item.label}</div>
                  <div className="mt-0.5 text-[11px] text-slate-400 leading-snug">{item.desc}</div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Right: Frosted Glass Login / Signup Card */}
        <section className="lg:col-span-5 flex justify-center lg:justify-end">
          <div className="cricket-card w-full max-w-md rounded-3xl p-6 sm:p-7 border border-amber-400/20">
            <div className="mb-5 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="animate-float-slow">
                  <CricketBallIcon className="h-8 w-8" />
                </div>
                <div>
                  <h2 className="text-xl font-extrabold text-white leading-tight">
                    {mode === 'login' ? 'Enter the Stadium' : 'Join the Stands'}
                  </h2>
                  <p className="text-xs text-slate-400">
                    {mode === 'login'
                      ? 'Log in to access the live match centre'
                      : 'Create your free fan pass in seconds'}
                  </p>
                </div>
              </div>
            </div>

            {/* Mode switcher */}
            <div
              className="mb-5 grid grid-cols-2 gap-1 rounded-2xl border border-slate-700/70 bg-slate-950/80 p-1 text-xs font-bold"
              role="tablist"
              aria-label="Authentication mode"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'login'}
                onClick={() => { setMode('login'); setError(''); }}
                className={`rounded-xl py-2 transition-all cursor-pointer ${
                  mode === 'login'
                    ? 'ipl-gold-btn'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Log In
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'signup'}
                onClick={() => { setMode('signup'); setError(''); }}
                className={`rounded-xl py-2 transition-all cursor-pointer ${
                  mode === 'signup'
                    ? 'turf-btn'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Sign Up
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3.5">
              {mode === 'signup' && (
                <div>
                  <label htmlFor="landing-name" className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Fan Display Name
                  </label>
                  <input
                    id="landing-name"
                    type="text"
                    required
                    minLength={2}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Dhoni Fan"
                    className="w-full rounded-xl border border-slate-700/90 bg-slate-950/75 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-amber-400 transition-colors"
                  />
                </div>
              )}

              <div>
                <label htmlFor="landing-email" className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Email Address
                </label>
                <input
                  id="landing-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="fan@krikbuzz.live"
                  className="w-full rounded-xl border border-slate-700/90 bg-slate-950/75 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-amber-400 transition-colors"
                />
              </div>

              <div>
                <label htmlFor="landing-password" className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <input
                    id="landing-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    className="w-full rounded-xl border border-slate-700/90 bg-slate-950/75 px-3.5 py-2.5 pr-10 text-sm text-white placeholder:text-slate-500 focus:border-amber-400 transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-400 hover:text-white cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {error && (
                <div
                  role="alert"
                  className="rounded-xl border border-rose-500/40 bg-rose-500/15 px-3.5 py-2.5 text-xs font-medium text-rose-200"
                >
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className={`w-full rounded-xl py-3 text-sm font-black uppercase tracking-wider transition-all disabled:opacity-50 cursor-pointer ${
                  mode === 'login' ? 'ipl-gold-btn' : 'turf-btn'
                }`}
              >
                {submitting
                  ? 'Entering Match Centre…'
                  : mode === 'login'
                    ? 'Open Live Dashboard →'
                    : 'Create Fan Pass & Watch →'}
              </button>
            </form>

            {/* Quick demo account pills */}
            <div className="mt-5 border-t border-slate-800/80 pt-4">
              <p className="mb-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                One-Click Demo Passes
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => fillDemo('fan')}
                  className="flex items-center justify-center gap-1.5 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3 py-2 text-xs font-bold text-emerald-300 hover:bg-emerald-500/20 transition-colors cursor-pointer"
                >
                  <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Demo Fan</span>
                </button>
                <button
                  type="button"
                  onClick={() => fillDemo('admin')}
                  className="flex items-center justify-center gap-1.5 rounded-xl border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-xs font-bold text-amber-300 hover:bg-amber-500/20 transition-colors cursor-pointer"
                >
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Demo Admin</span>
                </button>
              </div>
              <p className="mt-2 text-center text-[10px] text-slate-500">
                Fills credentials instantly — click <strong className="text-slate-400">Open Live Dashboard</strong> to enter.
              </p>
            </div>
          </div>
        </section>
      </main>

      <footer className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-2 border-t border-slate-800/60 px-4 py-3 text-[11px] text-slate-500 sm:px-6">
        <span>Krikbuzz Live · Real-Time Cricket Match Centre</span>
        <span>Live Ball-by-Ball · Predictions · Moderated Chat · AI Q&A</span>
      </footer>
    </div>
  );
}
