import express from 'express';
import crypto from 'node:crypto';
import { PREDICTION_BUCKETS, computeScorecard } from '../cricket.js';

export function createPredictionsRouter({ db, auth }) {
  const router = express.Router({ mergeParams: true });

  // Required contract: POST /api/matches/:id/predictions { innings, over, bucket }
  router.post('/:id/predictions', auth.requireAuth, async (req, res, next) => {
    try {
      const match = await db.getMatch(req.params.id);
      if (!match) return res.status(404).json({ error: 'Match not found' });

      const innings = Number(req.body?.innings);
      const over = Number(req.body?.over);
      const bucket = String(req.body?.bucket || '').trim();

      if (![1, 2].includes(innings)) {
        return res.status(400).json({ error: 'innings must be 1 or 2' });
      }
      if (!Number.isInteger(over) || over < 1 || over > match.oversPerInnings) {
        return res.status(400).json({ error: `over must be an integer between 1 and ${match.oversPerInnings}` });
      }
      if (!PREDICTION_BUCKETS.includes(bucket)) {
        return res.status(400).json({ error: `bucket must be one of: ${PREDICTION_BUCKETS.join(', ')}` });
      }

      const cycleBalls = await db.getCycleBalls(match.id, match.currentCycle);
      const scorecard = computeScorecard(match, cycleBalls);

      if (scorecard.matchCompleted) {
        return res.status(409).json({ error: 'Match has ended; predictions are closed' });
      }

      // Lock rule (M4): locked once the innings has passed or the first ball of that over is bowled.
      if (innings < scorecard.currentInnings) {
        return res.status(409).json({ error: `Predictions for innings ${innings} are closed` });
      }
      const existingBallsInOver = cycleBalls.some((b) => b.innings === innings && b.over === over);
      if (existingBallsInOver) {
        return res.status(409).json({ error: `Over ${over} has already started — predictions are locked` });
      }

      try {
        const prediction = await db.createPrediction({
          id: crypto.randomUUID(),
          matchId: match.id,
          cycle: match.currentCycle,
          userId: req.user.id,
          innings,
          over,
          bucket,
        });
        return res.status(201).json({ prediction });
      } catch (err) {
        if (String(err?.message || '').toLowerCase().includes('unique') || err?.code === '23505') {
          return res.status(409).json({ error: `You already submitted a prediction for Innings ${innings}, Over ${over}` });
        }
        throw err;
      }
    } catch (err) {
      next(err);
    }
  });

  router.get('/:id/predictions/me', auth.requireAuth, async (req, res, next) => {
    try {
      const match = await db.getMatch(req.params.id);
      if (!match) return res.status(404).json({ error: 'Match not found' });
      const predictions = await db.getUserPredictions(match.id, match.currentCycle, req.user.id);
      res.json({ predictions });
    } catch (err) {
      next(err);
    }
  });

  // Required contract: GET /api/matches/:id/leaderboard
  router.get('/:id/leaderboard', async (req, res, next) => {
    try {
      const match = await db.getMatch(req.params.id);
      if (!match) return res.status(404).json({ error: 'Match not found' });
      const leaderboard = await db.getLeaderboard(match.id, match.currentCycle);
      res.json({ leaderboard, matchId: match.id, cycle: match.currentCycle });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
