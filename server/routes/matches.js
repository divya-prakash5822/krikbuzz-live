import express from 'express';
import crypto from 'node:crypto';
import { computeScorecard } from '../cricket.js';
import { generateInningsSummary } from '../ai.js';

export function createMatchesRouter({ db, auth, simulator, wsHub }) {
  const router = express.Router();

  router.get('/', async (_req, res, next) => {
    try {
      const matches = await db.listMatches();
      const enriched = await Promise.all(
        matches.map(async (m) => {
          const cycleBalls = await db.getCycleBalls(m.id, m.currentCycle);
          const scorecard = computeScorecard(m, cycleBalls);
          return {
            ...m,
            simulatorRunning: simulator.isRunning(m.id),
            connectedClients: wsHub.getClientCount(m.id),
            scorecard,
          };
        })
      );
      res.json({ matches: enriched });
    } catch (err) {
      next(err);
    }
  });

  router.get('/:id', async (req, res, next) => {
    try {
      const match = await db.getMatch(req.params.id);
      if (!match) return res.status(404).json({ error: 'Match not found' });

      const cycleBalls = await db.getCycleBalls(match.id, match.currentCycle);
      const scorecard = computeScorecard(match, cycleBalls);
      const summaries = await db.getInningsSummaries(match.id, match.currentCycle);
      res.json({
        match: {
          ...match,
          simulatorRunning: simulator.isRunning(match.id),
          connectedClients: wsHub.getClientCount(match.id),
        },
        scorecard,
        balls: cycleBalls.slice(-60),
        summaries,
      });
    } catch (err) {
      next(err);
    }
  });

  // G2: AI Innings Summary (3 grounded highlights per completed innings)
  router.get('/:id/summaries', async (req, res, next) => {
    try {
      const match = await db.getMatch(req.params.id);
      if (!match) return res.status(404).json({ error: 'Match not found' });

      const existing = await db.getInningsSummaries(match.id, match.currentCycle);
      const cycleBalls = await db.getCycleBalls(match.id, match.currentCycle);
      const scorecard = computeScorecard(match, cycleBalls);
      const byInn = new Map(existing.map((s) => [s.innings, s]));

      for (const inn of scorecard.innings) {
        if (inn.isComplete && !byInn.has(inn.innings)) {
          const generated = await generateInningsSummary(match, inn);
          const saved = await db.saveInningsSummary({
            id: crypto.randomUUID(),
            matchId: match.id,
            cycle: match.currentCycle,
            ...generated,
          });
          if (saved) byInn.set(saved.innings, saved);
        }
      }

      res.json({
        summaries: [...byInn.values()].sort((a, b) => a.innings - b.innings),
      });
    } catch (err) {
      next(err);
    }
  });

  // Required contract: GET /api/matches/:id/balls?since=<seq> -> { "balls": [...] }
  router.get('/:id/balls', async (req, res, next) => {
    try {
      const match = await db.getMatch(req.params.id);
      if (!match) return res.status(404).json({ error: 'Match not found' });

      const rawSince = req.query.since;
      const parsed = rawSince === undefined || rawSince === '' ? 0 : Number(rawSince);
      if (!Number.isFinite(parsed) || parsed < 0) {
        return res.status(400).json({ error: '`since` must be a non-negative integer' });
      }
      const since = Math.floor(parsed);
      const limit = Math.min(1000, Math.max(1, Number(req.query.limit || 500)));
      const balls = await db.getBallsSince(match.id, since, limit);
      res.json({ balls, lastSeq: match.lastSeq });
    } catch (err) {
      next(err);
    }
  });

  // Required contract: POST /api/matches/:id/simulate is ADMIN ONLY.
  router.post('/:id/simulate', auth.requireAdmin, async (req, res, next) => {
    try {
      const match = await db.getMatch(req.params.id);
      if (!match) return res.status(404).json({ error: 'Match not found' });

      const action = String(req.body?.action || 'step').toLowerCase();
      const outcome = req.body?.outcome || null;
      const count = Math.min(20, Math.max(1, Number(req.body?.count || 1)));
      const allowedOutcomes = new Set(['dot', '0', '1', '2', '3', '4', '6', 'wicket', 'wide', 'noball']);

      if (outcome && !allowedOutcomes.has(String(outcome))) {
        return res.status(400).json({ error: 'Invalid forced outcome' });
      }

      if (action === 'start') {
        await db.updateMatchState(match.id, { status: 'live' });
        simulator.start(match.id);
        const updated = await db.getMatch(match.id);
        return res.json({ status: 'started', simulatorRunning: true, match: updated });
      }

      if (action === 'pause' || action === 'stop') {
        simulator.stop(match.id);
        await db.updateMatchState(match.id, { status: 'paused' });
        const updated = await db.getMatch(match.id);
        return res.json({ status: 'paused', simulatorRunning: false, match: updated });
      }

      if (action === 'reset') {
        const result = await simulator.resetMatch(match.id);
        return res.json({ status: 'reset', ...result });
      }

      // Default: step 1..20 balls immediately.
      const created = [];
      let latestScorecard = null;
      let latestMatch = match;
      for (let i = 0; i < count; i += 1) {
        const step = await simulator.stepMatch(match.id, { outcome: outcome ? String(outcome) : null });
        if (step) {
          created.push(step.ball);
          latestScorecard = step.scorecard;
          latestMatch = step.match;
        }
      }
      return res.json({
        balls: created,
        match: latestMatch,
        scorecard: latestScorecard,
      });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
