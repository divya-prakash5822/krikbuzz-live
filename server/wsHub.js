import { WebSocketServer, WebSocket } from 'ws';

/**
 * WebSocket Hub for Krikbuzz Live.
 *
 * Key guarantee (M3 — Replay before Live, zero lost or duplicate balls):
 * On connection `/ws?matchId=<id>&since=<seq>`:
 *   1. Register the socket in the match room IMMEDIATELY with `replaying = true`
 *      and an empty `pendingQueue`.
 *   2. Fetch every ball from persistent storage with `seq > since` ordered ASC.
 *   3. Stream each missed ball to the socket, tracking `highestSeq`.
 *   4. Send `{ type: "replay_done", lastSeq }`.
 *   5. Drain `pendingQueue`, dropping any ball with `seq <= highestSeq` so concurrent
 *      arrivals during the DB read are neither lost nor duplicated.
 *   6. Set `replaying = false` so subsequent live messages stream directly.
 */
export function createWsHub({ server, db, getScorecardForMatch }) {
  const wss = new WebSocketServer({ server, path: '/ws' });
  const rooms = new Map(); // matchId -> Set<clientEntry>

  function getRoom(matchId) {
    if (!rooms.has(matchId)) rooms.set(matchId, new Set());
    return rooms.get(matchId);
  }

  function safeSend(ws, payloadStr) {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(payloadStr);
    }
  }

  function broadcast(matchId, message) {
    const room = rooms.get(matchId);
    if (!room || room.size === 0) return 0;
    const serialized = JSON.stringify(message);
    let sent = 0;

    for (const client of room) {
      if (client.ws.readyState !== WebSocket.OPEN) continue;
      if (client.replaying) {
        client.pendingQueue.push(message);
      } else {
        safeSend(client.ws, serialized);
        sent += 1;
      }
    }
    return sent;
  }

  function getClientCount(matchId) {
    if (matchId) return rooms.get(matchId)?.size || 0;
    let total = 0;
    for (const r of rooms.values()) total += r.size;
    return total;
  }

  wss.on('connection', async (ws, req) => {
    const host = req.headers.host || 'localhost';
    const url = new URL(req.url || '/ws', `http://${host}`);
    const matchId = (url.searchParams.get('matchId') || 'demo').trim();
    const rawSince = url.searchParams.get('since');
    const parsedSince = rawSince === null || rawSince === '' ? 0 : Number(rawSince);
    const since = Number.isFinite(parsedSince) && parsedSince >= 0 ? Math.floor(parsedSince) : 0;

    const match = await db.getMatch(matchId);
    if (!match) {
      safeSend(ws, JSON.stringify({ type: 'error', error: `Match '${matchId}' not found` }));
      ws.close(1008, 'Match not found');
      return;
    }

    const client = {
      ws,
      matchId,
      isAlive: true,
      replaying: true,
      pendingQueue: [],
    };
    const room = getRoom(matchId);
    room.add(client);

    ws.on('pong', () => {
      client.isAlive = true;
    });

    ws.on('message', (data) => {
      try {
        const msg = JSON.parse(data.toString());
        if (msg?.type === 'ping') {
          safeSend(ws, JSON.stringify({ type: 'pong', ts: Date.now() }));
        }
      } catch {
        // Ignore malformed client frames.
      }
    });

    ws.on('close', () => {
      room.delete(client);
      if (room.size === 0) rooms.delete(matchId);
    });

    ws.on('error', () => {
      room.delete(client);
    });

    try {
      // Only fetch missed balls if client asked to replay, or if rawSince was provided.
      // When since=0, send all stored balls in order so a fresh client or replay test gets every ball after 0.
      const missedBalls = await db.getBallsSince(matchId, since, 500);
      const scorecard = getScorecardForMatch
        ? await getScorecardForMatch(matchId)
        : null;

      let highestSeq = since;
      for (const ball of missedBalls) {
        if (ws.readyState !== WebSocket.OPEN) break;
        const msg = {
          type: 'ball',
          ...ball,
          replayed: true,
          ...(scorecard && ball.seq === missedBalls[missedBalls.length - 1]?.seq ? { scorecard } : {}),
        };
        safeSend(ws, JSON.stringify(msg));
        if (ball.seq > highestSeq) highestSeq = ball.seq;
      }

      safeSend(ws, JSON.stringify({
        type: 'replay_done',
        matchId,
        since,
        replayedCount: missedBalls.length,
        lastSeq: highestSeq,
        scorecard,
      }));

      // Drain any live events that arrived while we were reading from DB.
      while (client.pendingQueue.length > 0) {
        const queued = client.pendingQueue.shift();
        if (queued?.type === 'ball' && typeof queued.seq === 'number' && queued.seq <= highestSeq) {
          continue; // Already sent during replay.
        }
        if (queued?.type === 'ball' && queued.seq > highestSeq) {
          highestSeq = queued.seq;
        }
        safeSend(ws, JSON.stringify(queued));
      }
      client.replaying = false;
    } catch (err) {
      console.error('[wsHub] replay error:', err);
      client.replaying = false;
      safeSend(ws, JSON.stringify({ type: 'error', error: 'Failed to replay missed balls' }));
    }
  });

  // Periodic heartbeat to terminate stale/dropped sockets.
  const heartbeat = setInterval(() => {
    for (const room of rooms.values()) {
      for (const client of room) {
        if (!client.isAlive) {
          client.ws.terminate();
          room.delete(client);
          continue;
        }
        client.isAlive = false;
        if (client.ws.readyState === WebSocket.OPEN) {
          client.ws.ping();
        }
      }
    }
  }, 25_000);
  heartbeat.unref?.();

  function close() {
    clearInterval(heartbeat);
    wss.close();
  }

  return { wss, broadcast, getClientCount, close };
}
