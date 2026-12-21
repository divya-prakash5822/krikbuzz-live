import express from 'express';
import crypto from 'node:crypto';
import { createRateLimiter } from '../rateLimit.js';
import { moderateChatMessage } from '../ai.js';

export function createChatRouter({ db, auth, wsHub, rateLimiter }) {
  const router = express.Router({ mergeParams: true });
  // M5: 5 messages per 10 seconds per user
  const limiter = rateLimiter || createRateLimiter({ maxEvents: 5, windowMs: 10_000 });

  router.get('/:id/chat', async (req, res, next) => {
    try {
      const match = await db.getMatch(req.params.id);
      if (!match) return res.status(404).json({ error: 'Match not found' });
      const messages = await db.getRecentChat(match.id, 80);
      res.json({ messages });
    } catch (err) {
      next(err);
    }
  });

  // Required contract: POST /api/matches/:id/chat { text }
  router.post('/:id/chat', auth.requireAuth, async (req, res, next) => {
    try {
      const match = await db.getMatch(req.params.id);
      if (!match) return res.status(404).json({ error: 'Match not found' });

      const text = String(req.body?.text || '').trim();
      if (!text) {
        return res.status(400).json({ error: 'Chat message cannot be empty' });
      }
      if (text.length > 300) {
        return res.status(400).json({ error: 'Chat message must be 300 characters or less' });
      }

      // Check rate limit first so spammers don't burn LLM moderation quota.
      const limitResult = limiter.check(`${match.id}:${req.user.id}`);
      if (!limitResult.allowed) {
        res.set('Retry-After', String(limitResult.retryAfterSeconds));
        return res.status(429).json({
          error: 'Rate limit exceeded: maximum 5 messages per 10 seconds',
          retryAfterSeconds: limitResult.retryAfterSeconds,
        });
      }

      // AI + rule-based moderation (returns HTTP 422 on abuse).
      const mod = await moderateChatMessage(text);
      if (!mod.allowed) {
        return res.status(422).json({
          error: 'Message blocked by moderation',
          reason: mod.reason,
          source: mod.source,
        });
      }

      const message = await db.insertChatMessage({
        id: crypto.randomUUID(),
        matchId: match.id,
        userId: req.user.id,
        userName: req.user.name,
        text,
      });

      wsHub.broadcast(match.id, {
        type: 'chat',
        matchId: match.id,
        message,
      });

      return res.status(201).json({ message });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
