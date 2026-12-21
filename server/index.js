import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import crypto from 'node:crypto';
import express from 'express';
import cors from 'cors';
import { config, hasLlmKey } from './config.js';
import { createDatabase } from './db/index.js';
import { createAuthMiddleware, hashPassword } from './auth.js';
import { computeScorecard, TEAMS } from './cricket.js';
import { createWsHub } from './wsHub.js';
import { createSimulator } from './simulator.js';
import { createAuthRouter } from './routes/auth.js';
import { createMatchesRouter } from './routes/matches.js';
import { createPredictionsRouter } from './routes/predictions.js';
import { createChatRouter } from './routes/chat.js';
import { createAskRouter } from './routes/ask.js';

export async function createApp(options = {}) {
  const db = options.db || (await createDatabase(options.dbOptions));
  const simulatorEnabled = options.simulatorEnabled ?? config.simulatorEnabled;
  const simulatorIntervalMs = options.simulatorIntervalMs ?? config.simulatorIntervalMs;
  const seedInitialBalls = options.seedInitialBalls ?? 12; // 2 completed overs so UI looks alive immediately

  // Seed admin and demo fan accounts idempotently.
  if (!(await db.findUserByEmail(config.adminEmail))) {
    await db.createUser({
      id: crypto.randomUUID(),
      email: config.adminEmail,
      passwordHash: hashPassword(config.adminPassword),
      name: config.adminName,
      role: 'admin',
    });
  }
  if (!(await db.findUserByEmail(config.demoFanEmail))) {
    await db.createUser({
      id: crypto.randomUUID(),
      email: config.demoFanEmail,
      passwordHash: hashPassword(config.demoFanPassword),
      name: config.demoFanName,
      role: 'fan',
    });
  }

  // Seed the always-live `demo` match.
  await db.upsertMatch({
    id: 'demo',
    title: 'India vs Australia — Live T10 Thriller',
    shortTitle: 'IND vs AUS',
    venue: 'Wankhede Stadium, Mumbai',
    format: 'T10',
    oversPerInnings: 10,
    teamA: { name: TEAMS.IND.name, code: TEAMS.IND.code, color: TEAMS.IND.color },
    teamB: { name: TEAMS.AUS.name, code: TEAMS.AUS.code, color: TEAMS.AUS.color },
    status: 'live',
    currentCycle: 1,
    currentInnings: 1,
    lastSeq: 0,
    tossSummary: 'India won the toss and elected to bat first',
  });

  const app = express();
  app.set('trust proxy', 1);
  app.use(cors({
    origin: config.corsOrigin === '*' ? true : config.corsOrigin.split(',').map((s) => s.trim()),
    credentials: true,
  }));
  app.use(express.json({ limit: '256kb' }));

  const server = http.createServer(app);
  const auth = createAuthMiddleware(db);

  async function getScorecardForMatch(matchId) {
    const match = await db.getMatch(matchId);
    if (!match) return null;
    const cycleBalls = await db.getCycleBalls(matchId, match.currentCycle);
    return computeScorecard(match, cycleBalls);
  }

  const wsHub = createWsHub({ server, db, getScorecardForMatch });
  const simulator = createSimulator({ db, wsHub, intervalMs: simulatorIntervalMs });

  // Seed initial deliveries for `demo` on first boot (skip AI calls during seed for instant startup).
  const demoMatch = await db.getMatch('demo');
  if (demoMatch && demoMatch.lastSeq === 0 && seedInitialBalls > 0) {
    for (let i = 0; i < seedInitialBalls; i += 1) {
      await simulator.stepMatch('demo', { skipAsyncAi: true });
    }
  }

  // Required contract: GET /api/health -> { "status": "ok" }
  app.get('/api/health', async (_req, res) => {
    try {
      const m = await db.getMatch('demo');
      res.json({
        status: 'ok',
        db: db.kind,
        ai: hasLlmKey() ? 'llm+fallback' : 'deterministic-fallback',
        demoSeq: m?.lastSeq ?? 0,
        wsClients: wsHub.getClientCount(),
      });
    } catch {
      res.status(503).json({ status: 'error' });
    }
  });

  app.use(auth.attachUser);
  app.use('/api/auth', createAuthRouter({ db, auth }));
  app.use('/api/matches', createMatchesRouter({ db, auth, simulator, wsHub }));
  app.use('/api/matches', createPredictionsRouter({ db, auth }));
  app.use('/api/matches', createChatRouter({ db, auth, wsHub, rateLimiter: options.chatRateLimiter }));
  app.use('/api/matches', createAskRouter({ db }));

  // Serve built React frontend for single-origin production deployments.
  if (fs.existsSync(config.clientDistDir)) {
    app.use(express.static(config.clientDistDir));
    app.get('/{*splat}', (req, res, next) => {
      if (req.path.startsWith('/api/') || req.path.startsWith('/ws')) return next();
      res.sendFile(path.join(config.clientDistDir, 'index.html'));
    });
  } else {
    app.get('/', (_req, res) => {
      res.json({
        name: 'Krikbuzz Live API',
        status: 'ok',
        docs: 'Build the frontend with `npm run build` to serve the web client here.',
      });
    });
  }

  app.use((err, _req, res, _next) => {
    console.error('[server] unhandled error:', err);
    res.status(500).json({ error: 'Internal server error' });
  });

  if (simulatorEnabled) {
    simulator.start('demo', simulatorIntervalMs);
  }

  async function close() {
    simulator.stopAll();
    wsHub.close();
    await new Promise((resolve) => server.close(resolve));
    await db.close();
  }

  return { app, server, db, wsHub, simulator, close };
}

// Only bind port when run directly (not when imported by contract tests).
const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));

if (isMain) {
  createApp()
    .then(({ server, db }) => {
      server.listen(config.port, () => {
        console.log(`Krikbuzz Live running at http://localhost:${config.port} (db=${db.kind}, ai=${hasLlmKey() ? 'llm+fallback' : 'fallback'}, sim=${config.simulatorEnabled})`);
      });
    })
    .catch((err) => {
      console.error('Failed to start Krikbuzz Live:', err);
      process.exit(1);
    });
}
