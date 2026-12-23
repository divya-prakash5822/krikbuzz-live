import { TEAMS, computeScorecard, scorePrediction } from './cricket.js';
import { buildFallbackCommentary, generateBallCommentary, generateInningsSummary } from './ai.js';
import crypto from 'node:crypto';

const WICKET_TYPES = ['caught', 'bowled', 'lbw', 'caught behind', 'run out'];

// Realistic T10 scoring distribution (keeps the match lively and thrilling).
const WEIGHTED_OUTCOMES = [
  { key: 'dot', weight: 22 },
  { key: '1', weight: 30 },
  { key: '2', weight: 12 },
  { key: '3', weight: 3 },
  { key: '4', weight: 15 },
  { key: '6', weight: 9 },
  { key: 'wicket', weight: 5 },
  { key: 'wide', weight: 3 },
  { key: 'noball', weight: 1 },
];

function pickOutcome(forcedOutcome) {
  if (forcedOutcome) return forcedOutcome;
  const total = WEIGHTED_OUTCOMES.reduce((s, o) => s + o.weight, 0);
  let r = Math.random() * total;
  for (const item of WEIGHTED_OUTCOMES) {
    r -= item.weight;
    if (r <= 0) return item.key;
  }
  return '1';
}

function buildDeliveryFromOutcome(outcomeKey, context) {
  const { innings, legalBallsSoFar, batter, bowler, nonStriker } = context;
  const overNum = Math.floor(legalBallsSoFar / 6) + 1;
  const ballInOver = (legalBallsSoFar % 6) + 1;

  const base = {
    innings,
    over: overNum,
    ballInOver,
    batter,
    bowler,
    nonStriker,
    runsBatter: 0,
    runsExtra: 0,
    totalRuns: 0,
    extraType: null,
    isLegal: true,
    isWicket: false,
    wicketType: null,
    dismissedPlayer: null,
    outcomeLabel: '0',
  };

  switch (outcomeKey) {
    case 'dot':
    case '0':
      return { ...base, legalBallCount: legalBallsSoFar + 1, outcomeLabel: '0' };
    case '1':
      return { ...base, legalBallCount: legalBallsSoFar + 1, runsBatter: 1, totalRuns: 1, outcomeLabel: '1' };
    case '2':
      return { ...base, legalBallCount: legalBallsSoFar + 1, runsBatter: 2, totalRuns: 2, outcomeLabel: '2' };
    case '3':
      return { ...base, legalBallCount: legalBallsSoFar + 1, runsBatter: 3, totalRuns: 3, outcomeLabel: '3' };
    case '4':
      return { ...base, legalBallCount: legalBallsSoFar + 1, runsBatter: 4, totalRuns: 4, outcomeLabel: '4' };
    case '6':
      return { ...base, legalBallCount: legalBallsSoFar + 1, runsBatter: 6, totalRuns: 6, outcomeLabel: '6' };
    case 'wide':
      return {
        ...base,
        isLegal: false,
        legalBallCount: legalBallsSoFar,
        ballInOver: (legalBallsSoFar % 6) + 1,
        runsExtra: 1,
        totalRuns: 1,
        extraType: 'wide',
        outcomeLabel: 'WD',
      };
    case 'noball':
      return {
        ...base,
        isLegal: false,
        legalBallCount: legalBallsSoFar,
        ballInOver: (legalBallsSoFar % 6) + 1,
        runsBatter: 1,
        runsExtra: 1,
        totalRuns: 2,
        extraType: 'no_ball',
        outcomeLabel: '1NB',
      };
    case 'wicket': {
      const wicketType = WICKET_TYPES[Math.floor(Math.random() * WICKET_TYPES.length)];
      return {
        ...base,
        legalBallCount: legalBallsSoFar + 1,
        isWicket: true,
        wicketType,
        dismissedPlayer: batter,
        outcomeLabel: 'W',
      };
    }
    default:
      return { ...base, legalBallCount: legalBallsSoFar + 1, runsBatter: 1, totalRuns: 1, outcomeLabel: '1' };
  }
}

export function createSimulator({ db, wsHub, intervalMs = 3000 }) {
  const timers = new Map();
  const stepping = new Set(); // Per-match mutex prevents overlapping ticks

  async function settleOverIfComplete(match, ball, scorecard) {
    if (!ball.isLegal || ball.ballInOver !== 6) return [];
    const overBalls = await db.getOverBalls(match.id, match.currentCycle, ball.innings, ball.over);
    const actualRuns = overBalls.reduce((sum, b) => sum + b.totalRuns, 0);
    const pending = await db.getPendingPredictionsForOver(match.id, match.currentCycle, ball.innings, ball.over);
    const settled = [];
    for (const p of pending) {
      const result = scorePrediction(p.bucket, actualRuns);
      const updated = await db.settlePrediction(p.id, result);
      settled.push(updated);
    }
    if (settled.length > 0 || pending.length === 0) {
      const leaderboard = await db.getLeaderboard(match.id, match.currentCycle);
      wsHub.broadcast(match.id, {
        type: 'over_complete',
        matchId: match.id,
        innings: ball.innings,
        over: ball.over,
        actualRuns,
        scorecard,
        settledCount: settled.length,
        leaderboard,
      });
    }
    return settled;
  }

  async function stepMatch(matchId, { outcome = null, skipAsyncAi = false } = {}) {
    if (stepping.has(matchId)) return null;
    stepping.add(matchId);

    try {
      let match = await db.getMatch(matchId);
      if (!match) return null;

      let cycleBalls = await db.getCycleBalls(matchId, match.currentCycle);
      let scorecard = computeScorecard(match, cycleBalls);

      // Loop forever for completed matches while keeping `seq` strictly increasing!
      if (scorecard.matchCompleted) {
        const nextCycle = match.currentCycle + 1;
        match = await db.updateMatchState(matchId, {
          currentCycle: nextCycle,
          currentInnings: 1,
          status: match.status === 'paused' ? 'paused' : 'live',
        });
        cycleBalls = [];
        scorecard = computeScorecard(match, cycleBalls);
        wsHub.broadcast(matchId, {
          type: 'match_reset',
          matchId,
          cycle: nextCycle,
          lastSeq: match.lastSeq,
          scorecard,
        });
      }

      const activeInn = scorecard.innings[scorecard.currentInnings - 1];
      const delivery = buildDeliveryFromOutcome(pickOutcome(outcome), {
        innings: scorecard.currentInnings,
        legalBallsSoFar: activeInn.legalBalls,
        batter: scorecard.striker.name,
        bowler: scorecard.bowler.name,
        nonStriker: scorecard.nonStriker.name,
      });

      const nextSeq = match.lastSeq + 1;
      const instantCommentary = buildFallbackCommentary(delivery);

      const savedBall = await db.insertBall({
        matchId,
        cycle: match.currentCycle,
        seq: nextSeq,
        ...delivery,
        commentary: instantCommentary,
        commentarySource: skipAsyncAi ? 'fallback' : 'pending',
      });

      match = { ...match, lastSeq: nextSeq, currentInnings: savedBall.innings };
      cycleBalls.push(savedBall);
      const updatedScorecard = computeScorecard(match, cycleBalls);

      // 1. Broadcast IMMEDIATELY (<10ms) — never wait on the LLM!
      wsHub.broadcast(matchId, {
        type: 'ball',
        ...savedBall,
        scorecard: updatedScorecard,
      });

      const matchWasInningsComplete = scorecard.innings[savedBall.innings - 1]?.isComplete || false;
      const updatedInnings = updatedScorecard.innings[savedBall.innings - 1];
      const justCompletedInnings = !matchWasInningsComplete && Boolean(updatedInnings?.isComplete);

      // 2. Settle predictions if this ball completed an over
      await settleOverIfComplete(match, savedBall, updatedScorecard);

      // 3. Fire-and-forget AI innings summary (G2) when an innings finishes
      if (justCompletedInnings && updatedInnings) {
        generateInningsSummary(match, updatedInnings)
          .then(async (summaryData) => {
            const saved = await db.saveInningsSummary({
              id: crypto.randomUUID(),
              matchId: match.id,
              cycle: match.currentCycle,
              ...summaryData,
            });
            wsHub.broadcast(match.id, {
              type: 'innings_summary',
              matchId: match.id,
              summary: saved,
            });
          })
          .catch((err) => console.warn('[simulator] innings summary error:', err.message));
      }

      // 4. Fire-and-forget AI commentary enrichment (updates DB + WS when ready)
      if (!skipAsyncAi) {
        generateBallCommentary(savedBall)
          .then(async ({ commentary, source }) => {
            await db.updateBallCommentary(matchId, savedBall.seq, commentary, source);
            wsHub.broadcast(matchId, {
              type: 'commentary',
              matchId,
              seq: savedBall.seq,
              commentary,
              source,
            });
          })
          .catch((err) => console.warn('[simulator] async commentary error:', err.message));
      }

      return { ball: savedBall, scorecard: updatedScorecard, match };
    } finally {
      stepping.delete(matchId);
    }
  }

  async function resetMatch(matchId) {
    const match = await db.getMatch(matchId);
    if (!match) return null;
    const nextCycle = match.currentCycle + 1;
    const updated = await db.updateMatchState(matchId, {
      currentCycle: nextCycle,
      currentInnings: 1,
      status: 'live',
    });
    const scorecard = computeScorecard(updated, []);
    wsHub.broadcast(matchId, {
      type: 'match_reset',
      matchId,
      cycle: nextCycle,
      lastSeq: updated.lastSeq,
      scorecard,
    });
    return { match: updated, scorecard };
  }

  function start(matchId, customIntervalMs = intervalMs) {
    stop(matchId);
    const timer = setInterval(() => {
      stepMatch(matchId).catch((err) => console.error(`[simulator:${matchId}] error:`, err));
    }, customIntervalMs);
    timer.unref?.();
    timers.set(matchId, timer);
  }

  function stop(matchId) {
    const existing = timers.get(matchId);
    if (existing) {
      clearInterval(existing);
      timers.delete(matchId);
    }
  }

  function isRunning(matchId) {
    return timers.has(matchId);
  }

  function stopAll() {
    for (const id of timers.keys()) stop(id);
  }

  return { stepMatch, resetMatch, start, stop, stopAll, isRunning };
}
