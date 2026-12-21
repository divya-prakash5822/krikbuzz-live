import { useCallback, useEffect, useState } from 'react';
import { Bot, List, MessageSquare, Target } from 'lucide-react';
import { apiRequest, clearAuthSession, getStoredToken, getStoredUser } from './api.js';
import { useMatchSocket } from './hooks/useMatchSocket.js';
import AuthPage from './components/AuthPage.jsx';
import Header from './components/Header.jsx';
import Scoreboard from './components/Scoreboard.jsx';
import BallFeed from './components/BallFeed.jsx';
import ScorecardTable from './components/ScorecardTable.jsx';
import PredictionsPanel from './components/PredictionsPanel.jsx';
import ChatPanel from './components/ChatPanel.jsx';
import AskPanel from './components/AskPanel.jsx';
import AdminControls from './components/AdminControls.jsx';

const MATCH_ID = 'demo';

const TABS = [
  { id: 'live', label: 'Live', icon: List },
  { id: 'predict', label: 'Predict', icon: Target },
  { id: 'chat', label: 'Chat', icon: MessageSquare },
  { id: 'ask', label: 'Ask AI', icon: Bot },
];

export default function App() {
  const [user, setUser] = useState(() => getStoredUser());
  const [activeTab, setActiveTab] = useState('live');
  const [desktopSideTab, setDesktopSideTab] = useState('predict');

  const [match, setMatch] = useState(null);
  const [scorecard, setScorecard] = useState(null);
  const [balls, setBalls] = useState([]);
  const [chatMessages, setChatMessages] = useState([]);
  const [leaderboard, setLeaderboard] = useState([]);
  const [myPredictions, setMyPredictions] = useState([]);
  const [loadError, setLoadError] = useState('');

  const loadMatchData = useCallback(async () => {
    try {
      setLoadError('');
      const [matchRes, chatRes, lbRes] = await Promise.all([
        apiRequest(`/api/matches/${MATCH_ID}`),
        apiRequest(`/api/matches/${MATCH_ID}/chat`),
        apiRequest(`/api/matches/${MATCH_ID}/leaderboard`),
      ]);
      setMatch(matchRes.match);
      setScorecard(matchRes.scorecard);
      setBalls(matchRes.balls || []);
      setChatMessages(chatRes.messages || []);
      setLeaderboard(lbRes.leaderboard || []);
    } catch (err) {
      setLoadError(err.message || 'Failed to load live match data.');
    }
  }, []);

  const loadMyPredictions = useCallback(async () => {
    if (!getStoredToken()) {
      setMyPredictions([]);
      return;
    }
    try {
      const res = await apiRequest(`/api/matches/${MATCH_ID}/predictions/me`);
      setMyPredictions(res.predictions || []);
    } catch {
      setMyPredictions([]);
    }
  }, []);

  useEffect(() => {
    loadMatchData();
    if (getStoredToken()) {
      apiRequest('/api/auth/me')
        .then((res) => setUser(res.user))
        .catch(() => {
          clearAuthSession();
          setUser(null);
        });
    }
  }, [loadMatchData]);

  useEffect(() => {
    if (user) loadMyPredictions();
    else setMyPredictions([]);
  }, [user, loadMyPredictions]);

  const { status: wsStatus, replayedNotice } = useMatchSocket(
    MATCH_ID,
    scorecard?.lastSeq || 0,
    {
      onBall: (msg) => {
        setBalls((prev) => {
          if (prev.some((b) => b.seq === msg.seq)) return prev;
          return [...prev, msg].slice(-80);
        });
        if (msg.scorecard) {
          setScorecard(msg.scorecard);
        }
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
        if (getStoredToken()) loadMyPredictions();
      },
      onMatchReset: (msg) => {
        setBalls([]);
        if (msg.scorecard) setScorecard(msg.scorecard);
        setLeaderboard([]);
        setMyPredictions([]);
      },
    }
  );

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
          loadMatchData();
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
        onLogout={handleLogout}
      />

      <main id="main-content" className="mx-auto max-w-6xl px-3 py-4 sm:px-5 space-y-4">
        {loadError && (
          <div role="alert" className="flex items-center justify-between gap-3 rounded-xl border border-rose-500/40 bg-rose-950/60 px-4 py-3 text-xs text-rose-200 backdrop-blur-md">
            <span>{loadError}</span>
            <button
              type="button"
              onClick={loadMatchData}
              className="rounded-lg bg-rose-500/25 px-2.5 py-1 font-bold hover:bg-rose-500/35 cursor-pointer"
            >
              Retry
            </button>
          </div>
        )}

        <Scoreboard match={match} scorecard={scorecard} />

        {user?.role === 'admin' && match && (
          <AdminControls
            matchId={MATCH_ID}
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
              matchId={MATCH_ID}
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
              matchId={MATCH_ID}
              messages={chatMessages}
              user={user}
              onSent={(m) =>
                setChatMessages((prev) => (prev.some((x) => x.id === m.id) ? prev : [...prev, m]))
              }
              onRequireAuth={handleLogout}
            />
          )}
          {activeTab === 'ask' && <AskPanel matchId={MATCH_ID} />}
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
                matchId={MATCH_ID}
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
                matchId={MATCH_ID}
                messages={chatMessages}
                user={user}
                onSent={(m) =>
                  setChatMessages((prev) => (prev.some((x) => x.id === m.id) ? prev : [...prev, m]))
                }
                onRequireAuth={handleLogout}
              />
            )}
            {desktopSideTab === 'ask' && <AskPanel matchId={MATCH_ID} />}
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
