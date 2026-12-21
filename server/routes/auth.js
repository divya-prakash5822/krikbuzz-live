import express from 'express';
import crypto from 'node:crypto';
import { hashPassword, verifyPassword, signToken } from '../auth.js';
import { mapPublicUser } from '../db/index.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function createAuthRouter({ db, auth }) {
  const router = express.Router();

  router.post('/signup', async (req, res, next) => {
    try {
      const email = String(req.body?.email || '').trim().toLowerCase();
      const password = String(req.body?.password || '');
      const name = String(req.body?.name || '').trim();

      if (!EMAIL_RE.test(email)) {
        return res.status(400).json({ error: 'Please enter a valid email address' });
      }
      if (password.length < 6) {
        return res.status(400).json({ error: 'Password must be at least 6 characters' });
      }
      if (name.length < 2 || name.length > 60) {
        return res.status(400).json({ error: 'Name must be between 2 and 60 characters' });
      }

      const existing = await db.findUserByEmail(email);
      if (existing) {
        return res.status(409).json({ error: 'An account with this email already exists' });
      }

      // Role is ALWAYS forced to 'fan' on public signup (M1: prevent privilege escalation).
      const user = await db.createUser({
        id: crypto.randomUUID(),
        email,
        passwordHash: hashPassword(password),
        name,
        role: 'fan',
      });

      const token = signToken(user);
      return res.status(201).json({ token, user: mapPublicUser(user) });
    } catch (err) {
      if (String(err?.message || '').toLowerCase().includes('unique') || err?.code === '23505') {
        return res.status(409).json({ error: 'An account with this email already exists' });
      }
      next(err);
    }
  });

  router.post('/login', async (req, res, next) => {
    try {
      const email = String(req.body?.email || '').trim().toLowerCase();
      const password = String(req.body?.password || '');
      if (!email || !password) {
        return res.status(400).json({ error: 'Email and password are required' });
      }

      const user = await db.findUserByEmail(email);
      if (!user || !verifyPassword(password, user.passwordHash)) {
        return res.status(401).json({ error: 'Invalid email or password' });
      }

      const token = signToken(user);
      return res.json({ token, user: mapPublicUser(user) });
    } catch (err) {
      next(err);
    }
  });

  router.get('/me', auth.requireAuth, (req, res) => {
    res.json({ user: req.user });
  });

  return router;
}
