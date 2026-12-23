import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import WebSocket from 'ws';
import { createApp } from '../server/index.js';
import { config } from '../server/config.js';

let appCtx;
let baseUrl;
let wsBaseUrl;
let fanToken;
let adminToken;

async function req(path, { method = 'GET', body, token } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data = await res.json();
  return { status: res.status, data };
}

function connectWs(path) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(`${wsBaseUrl}${path}`);
    const messages = [];
    ws.on('message', (raw) => {
      try {
        messages.push(JSON.parse(raw.toString()));
      } catch {
        // ignore
      }
    });
    ws.once('open', () => resolve({ ws, messages }));
    ws.once('error', reject);
  });
}

function waitFor(conditionFn, timeoutMs = 2500, intervalMs = 25) {
  return new Promise((resolve, reject) => {
    const start = Date.now();
    const t = setInterval(() => {
      if (conditionFn()) {
        clearInterval(t);
        resolve();
      } else if (Date.now() - start > timeoutMs) {
        clearInterval(t);
        reject(new Error(`Timed out after ${timeoutMs}ms`));
      }
    }, intervalMs);
  });
}

before(async () => {
  appCtx = await createApp({
    dbOptions: { databaseUrl: '', sqlitePath: ':memory:' },
    simulatorEnabled: false,
    seedInitialBalls: 6, // 1 completed over seeded
  });
  await new Promise((resolve) => appCtx.server.listen(0, '127.0.0.1', resolve));
  const addr = appCtx.server.address();
  baseUrl = `http://127.0.0.1:${addr.port}`;
  wsBaseUrl = `ws://127.0.0.1:${addr.port}`;
});

after(async () => {
  await appCtx.close();
});

describe('Krikbuzz Live required contract tests', () => {
  it('GET /api/health returns { status: "ok" }', async () => {
    const { status, data } = await req('/api/health');
    assert.equal(status, 200);
    assert.equal(data.status, 'ok');
  });

  it('Auth signup forces fan role, login returns token, admin login works', async () => {
    // Attempt privilege escalation with role: "admin" — server must ignore it!
    const signup = await req('/api/auth/signup', {
      method: 'POST',
      body: { email: 'alice@example.com', password: 'Password123', name: 'Alice', role: 'admin' },
    });
    assert.equal(signup.status, 201);
    assert.ok(signup.data.token);
    assert.equal(signup.data.user.role, 'fan');
    fanToken = signup.data.token;

    const dup = await req('/api/auth/signup', {
      method: 'POST',
      body: { email: 'alice@example.com', password: 'Password123', name: 'Alice 2' },
    });
    assert.equal(dup.status, 409);

    const login = await req('/api/auth/login', {
      method: 'POST',
      body: { email: 'alice@example.com', password: 'Password123' },
    });
    assert.equal(login.status, 200);
    assert.ok(login.data.token);

    const adminLogin = await req('/api/auth/login', {
      method: 'POST',
      body: { email: config.adminEmail, password: config.adminPassword },
    });
    assert.equal(adminLogin.status, 200);
    assert.equal(adminLogin.data.user.role, 'admin');
    adminToken = adminLogin.data.token;
  });

  it('POST /api/matches/demo/simulate enforces admin-only access', async () => {
    const unauth = await req('/api/matches/demo/simulate', { method: 'POST', body: { action: 'step' } });
    assert.equal(unauth.status, 401);

    const forbidden = await req('/api/matches/demo/simulate', {
      method: 'POST',
      token: fanToken,
      body: { action: 'step' },
    });
    assert.equal(forbidden.status, 403);

    const allowed = await req('/api/matches/demo/simulate', {
      method: 'POST',
      token: adminToken,
      body: { action: 'step', outcome: '4' },
    });
    assert.equal(allowed.status, 200);
    assert.equal(allowed.data.balls.length, 1);
    assert.equal(allowed.data.balls[0].seq, 7);
  });

  it('GET /api/matches and GET /api/matches/demo/balls?since=<seq> return strictly subsequent balls', async () => {
    const list = await req('/api/matches');
    assert.equal(list.status, 200);
    assert.ok(list.data.matches.some((m) => m.id === 'demo'));

    const sinceRes = await req('/api/matches/demo/balls?since=4');
    assert.equal(sinceRes.status, 200);
    assert.deepEqual(sinceRes.data.balls.map((b) => b.seq), [5, 6, 7]);
  });

  it('Predictions lock once over starts, prevent duplicates, and settle leaderboard accurately', async () => {
    const state = await req('/api/matches/demo');
    const lastBall = state.data.balls[state.data.balls.length - 1];
    const startedOver = lastBall.over; // guaranteed to have >= 1 ball bowled
    const openOver = state.data.scorecard.nextPrediction.over;
    const openInnings = state.data.scorecard.nextPrediction.innings;
    assert.ok(openOver > startedOver || openInnings > 1, 'next prediction over must not have started');

    // Currently active over has already started -> MUST lock with 409!
    const locked = await req('/api/matches/demo/predictions', {
      method: 'POST',
      token: fanToken,
      body: { innings: 1, over: startedOver, bucket: '6-10' },
    });
    assert.equal(locked.status, 409);

    // Next unstarted over -> allowed!
    const ok = await req('/api/matches/demo/predictions', {
      method: 'POST',
      token: fanToken,
      body: { innings: openInnings, over: openOver, bucket: '11+' },
    });
    assert.equal(ok.status, 201);

    // Duplicate prediction for same over -> 409!
    const dup = await req('/api/matches/demo/predictions', {
      method: 'POST',
      token: fanToken,
      body: { innings: openInnings, over: openOver, bucket: '0-5' },
    });
    assert.equal(dup.status, 409);

    // Finish the current over with legal '1's so `openOver` begins cleanly.
    const legalInStarted = state.data.scorecard.innings[0].legalBalls % 6;
    const remainingToStartOpen = legalInStarted === 0 ? 0 : 6 - legalInStarted;
    if (remainingToStartOpen > 0) {
      await req('/api/matches/demo/simulate', {
        method: 'POST',
        token: adminToken,
        body: { action: 'step', count: remainingToStartOpen, outcome: '1' },
      });
    }

    // Play all 6 legal balls of `openOver` as '2's -> 12 runs -> bucket '11+' -> exact match = 10 pts!
    await req('/api/matches/demo/simulate', {
      method: 'POST',
      token: adminToken,
      body: { action: 'step', count: 6, outcome: '2' },
    });

    const lb = await req('/api/matches/demo/leaderboard');
    assert.equal(lb.status, 200);
    const alice = lb.data.leaderboard.find((r) => r.name === 'Alice');
    assert.ok(alice);
    assert.equal(alice.points, 10);
    assert.equal(alice.exactHits, 1);
  });

  it('Fan chat enforces AI moderation (422) and rate limit (5 msgs / 10s -> 429)', async () => {
    const abused = await req('/api/matches/demo/chat', {
      method: 'POST',
      token: fanToken,
      body: { text: 'shut the fuck up loser' },
    });
    assert.equal(abused.status, 422);

    // 5 valid messages succeed (note: blocked abuse already consumed 1 slot in the sliding window).
    // Create a fresh user to cleanly verify 5 allowed then 6th => 429.
    const bobSignup = await req('/api/auth/signup', {
      method: 'POST',
      body: { email: 'bob@example.com', password: 'Password123', name: 'Bob' },
    });
    const bobToken = bobSignup.data.token;

    for (let i = 1; i <= 5; i += 1) {
      const ok = await req('/api/matches/demo/chat', {
        method: 'POST',
        token: bobToken,
        body: { text: `Great shot #${i}!` },
      });
      assert.equal(ok.status, 201);
    }
    const sixth = await req('/api/matches/demo/chat', {
      method: 'POST',
      token: bobToken,
      body: { text: 'Spam message #6' },
    });
    assert.equal(sixth.status, 429);
  });

  it('Ask the match returns grounded answer and refuses out-of-scope question', async () => {
    const res = await req('/api/matches/demo/ask', {
      method: 'POST',
      body: { question: 'Who is the top scorer?' },
    });
    assert.equal(res.status, 200);
    assert.ok(typeof res.data.answer === 'string' && res.data.answer.length > 5);

    const refused = await req('/api/matches/demo/ask', {
      method: 'POST',
      body: { question: 'What is Virat Kohli salary?' },
    });
    assert.equal(refused.status, 200);
    assert.equal(refused.data.refused, true);
  });

  it('GET /api/matches/demo/summaries returns array cleanly (G2)', async () => {
    const res = await req('/api/matches/demo/summaries');
    assert.equal(res.status, 200);
    assert.ok(Array.isArray(res.data.summaries));
  });

  it('WebSocket fans out to 50 concurrent clients within 1s AND replays missed balls on reconnect', async () => {
    const initialList = await req('/api/matches/demo/balls?since=0');
    const currentLastSeq = initialList.data.lastSeq;
    const replayFrom = currentLastSeq - 5;

    // Open 50 concurrent WS clients starting from `replayFrom`
    const clients = await Promise.all(
      Array.from({ length: 50 }, () => connectWs(`/ws?matchId=demo&since=${replayFrom}`))
    );

    try {
      // Every client must receive all 5 missed balls in strict ascending order before replay_done
      await waitFor(() =>
        clients.every((c) => c.messages.some((m) => m.type === 'replay_done'))
      );

      for (const c of clients) {
        const replayed = c.messages.filter((m) => m.type === 'ball').map((m) => m.seq);
        assert.deepEqual(
          replayed,
          [replayFrom + 1, replayFrom + 2, replayFrom + 3, replayFrom + 4, replayFrom + 5]
        );
      }

      // Now push 1 live ball and measure fan-out latency to all 50 clients
      const t0 = Date.now();
      const targetSeq = currentLastSeq + 1;
      await req('/api/matches/demo/simulate', {
        method: 'POST',
        token: adminToken,
        body: { action: 'step', outcome: '6' },
      });

      await waitFor(
        () => clients.every((c) => c.messages.some((m) => m.type === 'ball' && m.seq === targetSeq)),
        1000,
        15
      );
      const elapsed = Date.now() - t0;
      assert.ok(elapsed < 1000, `Expected fan-out < 1000ms, took ${elapsed}ms`);
    } finally {
      for (const c of clients) c.ws.close();
    }
  });
});
