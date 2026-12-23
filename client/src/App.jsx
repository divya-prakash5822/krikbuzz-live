import { useCallback, useEffect, useState } from 'react';
import { Bot, List, MessageSquare, Target, WifiOff } from 'lucide-react';
import { apiRequest, clearAuthSession, getStoredToken, getStoredUser } from './api.js';
import { useMatchSocket } from './hooks/useMatchSocket.js';
import AuthPage from './components/AuthPage.jsx';
import Header from './components/Header.jsx';
import MatchSwitcher from './components/MatchSwitcher.jsx';
import Scoreboard from './components/Scoreboard.jsx';
import InningsSummaryCard from './components/InningsSummaryCard.jsx';
import BallFeed from './components/BallFeed.jsx';
import ScorecardTable from './components/ScorecardTable.jsx';
import PredictionsPanel from './components/PredictionsPanel.jsx';
import ChatPanel from './components/ChatPanel.jsx';
import AskPanel from './components/AskPanel.jsx';
import AdminControls from './components/AdminControls.jsx';

const DEFAULT_MATCH_ID = 'demo';
const WICKET_PREF_KEY = 'krikbuzz_wicket_alerts';

function readCachedMatch(id) {
  try {
    const raw = localStorage.getItem(`krikbuzz_cache_${id}`);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function writeCachedMatch(id, payload) {
  try {
    localStorage.setItem(`krikbuzz_cache_${id}`, JSON.stringify(payload));
  } catch {
    // Ignore storage quota errors.
  }
}

const TABS = [
  { id: 'live', label: 'Live', icon: List },
  { id: 'predict', label: 'Predict', icon: Target },
  { id: 'chat', label: 'Chat', icon: MessageSquare },
  { id: 'ask', label: 'Ask AI', icon: Bot },
];

export default function App() {
  const [user, setUser] = useState(() => getStoredUser());
  const [matchId, setMatchId] = useState(DEFAULT_MATCH_ID);
  const [matches, setMatches] = useState([]);
  const [activeTab, setActiveTab] = useState('live');
  const [desktopSideTab, setDesktopSideTab] = useState('predict');

  const [match, setMatch] = useState(null);
  const [scorecard, setScorecard] = useState(null);
  const [balls, setBalls] = useState([]);
  const [summaries, setSummaries] = useState([]);
  const [chatMessages, setChatMessages] = useState([]);
  const [leaderboard, setLeaderboard] = useState([]);
  const [myPredictions, setMyPredictions] = useState([]);
  const [loadError, setLoadError] = useState('');
  const [isOffline, setIsOffline] = useState(() => (typeof navigator !== 'undefined' ? !navigator.onLine : false));
  const [wicketToast, setWicketToast] = useState(null);
  const [wicketAlerts, setWicketAlerts] = useState(() => {
    try {
      return localStorage.getItem(WICKET_PREF_KEY) === 'true';
    } catch {
      return false;
    }
  });

  const loadMatchesList = useCallback(async () => {
    try {
      const res = await apiRequest('/api/matches');
      setMatches(res.matches || []);
    } catch {
      // Non-fatal; active match fetch surfaces errors.
    }
  }, []);

  const loadMatchData = useCallback(async (targetId = matchId) => {
    try {
      setLoadError('');
      const [listRes, matchRes, chatRes, lbRes] = await Promise.all([
        apiRequest('/api/matches'),
        apiRequest(`/api/matches/${targetId}`),
        apiRequest(`/api/matches/${targetId}/chat`),
        apiRequest(`/api/matches/${targetId}/leaderboard`),
      ]);
      setMatches(listRes.matches || []);
      setMatch(matchRes.match);
      setScorecard(matchRes.scorecard);
      setBalls(matchRes.balls || []);
      setSummaries(matchRes.summaries || []);
      setChatMessages(chatRes.messages || []);
      setLeaderboard(lbRes.leaderboard || []);
      writeCachedMatch(targetId, {
        match: matchRes.match,
        scorecard: matchRes.scorecard,
        balls: matchRes.balls || [],
        summaries: matchRes.summaries || [],
      });
    } catch (err) {
      const cached = readCachedMatch(targetId);
      if (cached?.scorecard) {
        setMatch(cached.match);
        setScorecard(cached.scorecard);
        setBalls(cached.balls || []);
        setSummaries(cached.summaries || []);
        setLoadError('You appear offline — showing the last cached scorecard.');
      } else {
        setLoadError(err.message || 'Failed to load live match data.');
      }
    }
  }, [matchId]);

  useEffect(() => {
    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  async function handleToggleWicketAlerts() {
    if (!wicketAlerts && typeof Notification !== 'undefined' && Notification.permission === 'default') {
      try {
        await Notification.requestPermission();
      } catch {
        // In-app toast alerts still work even without OS permission.
      }
    }
    const next = !wicketAlerts;
    setWicketAlerts(next);
    try {
      localStorage.setItem(WICKET_PREF_KEY, String(next));
    } catch {
      // ignore
    }
  }

  const loadMyPredictions = useCallback(async (targetId = matchId) => {
    if (!getStoredToken()) {
      setMyPredictions([]);
      return;
    }
    try {
      const res = await apiRequest(`/api/matches/${targetId}/predictions/me`);
      setMyPredictions(res.predictions || []);
    } catch {
      setMyPredictions([]);
    }
  }, [matchId]);

  useEffect(() => {
    loadMatchData(matchId);
  }, [matchId, loadMatchData]);

  // Refresh the compact match switcher cards periodically so inactive scores stay fresh.
  useEffect(() => {
    const t = setInterval(loadMatchesList, 9000);
    return () => clearInterval(t);
  }, [loadMatchesList]);

  useEffect(() => {
    if (getStoredToken()) {
      apiRequest('/api/auth/me')
        .then((res) => setUser(res.user))
        .catch(() => {
          clearAuthSession();
          setUser(null);
        });
    }
  }, []);

  useEffect(() => {
    if (user) loadMyPredictions(matchId);
    else setMyPredictions([]);
  }, [user, matchId, loadMyPredictions]);

  const { status: wsStatus, replayedNotice } = useMatchSocket(
    matchId,
    0,
    {
      onBall: (msg) => {
        if (msg.matchId && msg.matchId !== matchId) return;
        setBalls((prev) => {
          if (prev.some((b) => b.seq === msg.seq)) return prev;
          return [...prev, msg].slice(-80);
        });
        if (msg.scorecard) {
          setScorecard(msg.scorecard);
          setMatches((prev) =>
            prev.map((m) => (m.id === matchId ? { ...m, scorecard: msg.scorecard, lastSeq: msg.seq } : m))
          );
          writeCachedMatch(matchId, {
            match,
            scorecard: msg.scorecard,
            balls: [...balls.filter((b) => b.seq !== msg.seq), msg].slice(-60),
            summaries,
          });
        }
        // Bonus: Wicket alert toast + browser push notification for live wickets
        if (msg.isWicket && !msg.replayed) {
          const text = `${msg.dismissedPlayer || msg.batter} (${msg.wicketType || 'out'}) b ${msg.bowler}`;
          setWicketToast({ seq: msg.seq, text });
          setTimeout(() => {
            setWicketToast((curr) => (curr?.seq === msg.seq ? null : curr));
          }, 5500);
          if (wicketAlerts && typeof Notification !== 'undefined' && Notification.permission === 'granted') {
            try {
              new Notification(`WICKET! ${msg.scorecard?.battingTeam?.code || ''} ${msg.scorecard?.runs ?? ''}/${msg.scorecard?.wickets ?? ''}`, {
                body: text,
                icon: '/icon.svg',
                tag: `wicket-${matchId}-${msg.seq}`,
              });
            } catch {
              // ignore
            }
          }
        }
      },
      onInningsSummary: (summary) => {
        if (!summary) return;
        setSummaries((prev) => {
          const filtered = prev.filter((s) => !(s.cycle === summary.cycle && s.innings === summary.innings));
          return [...filtered, summary].sort((a, b) => a.innings - b.innings);
        });
      },
      onReplayDone: (msg) => {
        if (msg.scorecard) setScorecard(msg.scorecard);
      },
      onCommentary: (msg) => {
        setBalls((prev) =>
          prev.map((b) =>
            b.seq === msg.seq
              ? { ...b, commentary: msg.commentary, commentarySource: msg.source }
              : b
          )
        );
      },
      onChat: (chatMsg) => {
        if (!chatMsg) return;
        setChatMessages((prev) => {
          if (prev.some((m) => m.id === chatMsg.id)) return prev;
          return [...prev, chatMsg].slice(-100);
        });
      },
      onOverComplete: (msg) => {
        if (msg.scorecard) setScorecard(msg.scorecard);
        if (msg.leaderboard) setLeaderboard(msg.leaderboard);
        if (getStoredToken()) loadMyPredictions(matchId);
      },
      onMatchReset: (msg) => {
        setBalls([]);
        setSummaries([]);
        if (msg.scorecard) setScorecard(msg.scorecard);
        setLeaderboard([]);
        setMyPredictions([]);
      },
    }
  );

  function handleSelectMatch(nextId) {
    if (nextId === matchId) return;
    setBalls([]);
    setSummaries([]);
    setScorecard(null);
    setChatMessages([]);
    setLeaderboard([]);
    setMyPredictions([]);
    setMatchId(nextId);
  }

  function handleLogout() {
    clearAuthSession();
    setUser(null);
    setMyPredictions([]);
    setActiveTab('live');
  }

  // First screen: IPL Stadium Login / Sign Up Page
  if (!user) {
    return (
      <AuthPage
        match={match}
        scorecard={scorecard}
        onSuccess={(loggedInUser) => {
          setUser(loggedInUser);
          loadMatchData(matchId);
        }}
      />
    );
  }

  // Authenticated view: Full IPL-themed Live Match Centre Dashboard
  return (
    <div className="stadium-dashboard-bg pb-20 lg:pb-8">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-amber-400 focus:px-3 focus:py-2 focus:text-xs focus:font-bold focus:text-slate-950"
      >
        Skip to match centre
      </a>

      <Header
        user={user}
        wsStatus={wsStatus}
        replayedNotice={replayedNotice}
        wicketAlerts={wicketAlerts}
        onToggleWicketAlerts={handleToggleWicketAlerts}
        onLogout={handleLogout}
      />

      <main id="main-content" className="mx-auto max-w-6xl px-3 py-4 sm:px-5 space-y-4">
        {isOffline && (
          <div role="status" className="flex items-center gap-2 rounded-xl border border-amber-400/40 bg-amber-950/70 px-4 py-2.5 text-xs font-semibold text-amber-200 backdrop-blur-md">
            <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Offline mode — displaying cached scorecard. Live updates will resume automatically when you reconnect.</span>
          </div>
        )}

        {wicketToast && (
          <div role="alert" aria-live="assertive" className="flex items-center justify-between gap-3 rounded-2xl border border-rose-400/60 bg-gradient-to-r from-rose-600/90 via-red-700/90 to-rose-600/90 px-4 py-3 text-xs sm:text-sm font-black text-white shadow-xl shadow-rose-900/50 animate-ball-pop">
            <span>WICKET! {wicketToast.text}</span>
            <button type="button" onClick={() => setWicketToast(null)} className="text-[11px] font-bold underline cursor-pointer">
              Dismiss
            </button>
          </div>
        )}
        {loadError && (
          <div role="alert" className="flex items-center justify-between gap-3 rounded-xl border border-rose-500/40 bg-rose-950/60 px-4 py-3 text-xs text-rose-200 backdrop-blur-md">
            <span>{loadError}</span>
            <button
              type="button"
              onClick={() => loadMatchData(matchId)}
              className="rounded-lg bg-rose-500/25 px-2.5 py-1 font-bold hover:bg-rose-500/35 cursor-pointer"
            >
              Retry
            </button>
          </div>
        )}

        <MatchSwitcher
          matches={matches}
          activeMatchId={matchId}
          onSelect={handleSelectMatch}
        />

        <Scoreboard match={match} scorecard={scorecard} />

        <InningsSummaryCard summaries={summaries} />

        {user?.role === 'admin' && match && (
          <AdminControls
            matchId={matchId}
            simulatorRunning={Boolean(match.simulatorRunning)}
            onStatusChange={(res) => {
              if (res?.match) setMatch((prev) => ({ ...prev, ...res.match, simulatorRunning: res.simulatorRunning ?? prev?.simulatorRunning }));
              if (res?.scorecard) setScorecard(res.scorecard);
            }}
          />
        )}

        {/* Mobile view: single tabbed panel */}
        <div className="lg:hidden space-y-4">
          {activeTab === 'live' && (
            <>
              <BallFeed balls={balls} />
              <ScorecardTable scorecard={scorecard} />
            </>
          )}
          {activeTab === 'predict' && (
            <PredictionsPanel
              matchId={matchId}
              scorecard={scorecard}
              user={user}
              myPredictions={myPredictions}
              leaderboard={leaderboard}
              onPredicted={(p) => setMyPredictions((prev) => [p, ...prev])}
              onRequireAuth={handleLogout}
            />
          )}
          {activeTab === 'chat' && (
            <ChatPanel
              matchId={matchId}
              messages={chatMessages}
              user={user}
              onSent={(m) =>
                setChatMessages((prev) => (prev.some((x) => x.id === m.id) ? prev : [...prev, m]))
              }
              onRequireAuth={handleLogout}
            />
          )}
          {activeTab === 'ask' && <AskPanel key={matchId} matchId={matchId} />}
        </div>

        {/* Desktop view: 2-column stadium match centre */}
        <div className="hidden lg:grid lg:grid-cols-12 lg:gap-5 lg:items-start">
          <div className="lg:col-span-7 space-y-4">
            <BallFeed balls={balls} />
            <ScorecardTable scorecard={scorecard} />
          </div>

          <div className="lg:col-span-5 space-y-4 sticky top-[76px]">
            <div
              className="cricket-card grid grid-cols-3 gap-1 rounded-2xl p-1.5"
              role="tablist"
              aria-label="Interactive match tools"
            >
              {[
                { id: 'predict', label: 'Predict', icon: Target },
                { id: 'chat', label: 'Fan Chat', icon: MessageSquare },
                { id: 'ask', label: 'Ask AI', icon: Bot },
              ].map((tab) => {
                const Icon = tab.icon;
                const active = desktopSideTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setDesktopSideTab(tab.id)}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-extrabold transition-all cursor-pointer ${
                      active
                        ? 'ipl-gold-btn'
                        : 'text-slate-300 hover:bg-slate-800/60 hover:text-white'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {desktopSideTab === 'predict' && (
              <PredictionsPanel
                matchId={matchId}
                scorecard={scorecard}
                user={user}
                myPredictions={myPredictions}
                leaderboard={leaderboard}
                onPredicted={(p) => setMyPredictions((prev) => [p, ...prev])}
                onRequireAuth={handleLogout}
              />
            )}
            {desktopSideTab === 'chat' && (
              <ChatPanel
                matchId={matchId}
                messages={chatMessages}
                user={user}
                onSent={(m) =>
                  setChatMessages((prev) => (prev.some((x) => x.id === m.id) ? prev : [...prev, m]))
                }
                onRequireAuth={handleLogout}
              />
            )}
            {desktopSideTab === 'ask' && <AskPanel key={matchId} matchId={matchId} />}
          </div>
        </div>
      </main>

      {/* Mobile bottom tab navigation */}
      <nav
        aria-label="Match centre sections"
        className="fixed bottom-0 inset-x-0 z-30 border-t border-amber-400/20 bg-[#060d18]/90 backdrop-blur-xl lg:hidden"
      >
        <div className="mx-auto grid max-w-md grid-cols-4 px-2 py-1.5" role="tablist">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={`flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[10px] font-bold transition-colors cursor-pointer ${
                  active ? 'text-amber-300 bg-amber-400/15' : 'text-slate-400'
                }`}
              >
                <Icon className="h-4.5 w-4.5" aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
