import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { config } from './config.js';

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password, storedHash) {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, keyHex] = storedHash.split(':');
  const derived = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

export function signToken(user, secret = config.jwtSecret) {
  return jwt.sign(
    {
      sub: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
    },
    secret,
    { expiresIn: '7d' }
  );
}

export function verifyToken(token, secret = config.jwtSecret) {
  return jwt.verify(token, secret);
}

export function extractBearerToken(req) {
  const header = req.headers.authorization || '';
  if (header.startsWith('Bearer ')) {
    return header.slice(7).trim();
  }
  return null;
}

export function createAuthMiddleware(db, secret = config.jwtSecret) {
  async function attachUser(req, _res, next) {
    const token = extractBearerToken(req);
    if (!token) return next();
    try {
      const payload = verifyToken(token, secret);
      const user = await db.findUserById(payload.sub);
      if (user) {
        req.user = {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
        };
      }
    } catch {
      // Invalid token simply leaves req.user undefined for optional-auth routes.
    }
    next();
  }

  async function requireAuth(req, res, next) {
    const token = extractBearerToken(req);
    if (!token) {
      return res.status(401).json({ error: 'Authentication required' });
    }
    try {
      const payload = verifyToken(token, secret);
      const user = await db.findUserById(payload.sub);
      if (!user) {
        return res.status(401).json({ error: 'User no longer exists' });
      }
      req.user = {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
      };
      next();
    } catch {
      return res.status(401).json({ error: 'Invalid or expired token' });
    }
  }

  function requireAdmin(req, res, next) {
    requireAuth(req, res, () => {
      if (req.user.role !== 'admin') {
        return res.status(403).json({ error: 'Admin role required' });
      }
      next();
    });
  }

  return { attachUser, requireAuth, requireAdmin };
}
