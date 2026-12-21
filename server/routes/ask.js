import express from 'express';
import { askTheMatch } from '../ai.js';
import { createRateLimiter } from '../rateLimit.js';

export function createAskRouter({ db }) {
  const router = express.Router({ mergeParams: true });
  const askLimiter = createRateLimiter({ maxEvents: 15, windowMs: 30_000 });

  // Required contract: POST /api/matches/:id/ask { question } -> { "answer": "..." }
  router.post('/:id/ask', async (req, res, next) => {
    try {
      const match = await db.getMatch(req.params.id);
      if (!match) return res.status(404).json({ error: 'Match not found' });

      const question = String(req.body?.question || '').trim();
      if (!question) {
        return res.status(400).json({ error: 'Please provide a question' });
      }
      if (question.length > 300) {
        return res.status(400).json({ error: 'Question must be 300 characters or less' });
      }

      const rateKey = req.user?.id || req.ip || 'anon';
      const rl = askLimiter.check(rateKey);
      if (!rl.allowed) {
        res.set('Retry-After', String(rl.retryAfterSeconds));
        return res.status(429).json({ error: 'Too many questions. Please wait a moment and try again.' });
      }

      const cycleBalls = await db.getCycleBalls(match.id, match.currentCycle);
      const result = await askTheMatch(question, match, cycleBalls);
      return res.json(result);
    } catch (err) {
      next(err);
    }
  });

  return router;
}
