# Krikbuzz Live — Architecture

## System Overview

Krikbuzz Live is deployed as a **single-origin Node.js service** serving:
1. Built React/Vite SPA static assets (`client/dist`)
2. Express REST API (`/api/*`)
3. Stateful WebSocket hub (`/ws?matchId=<id>&since=<seq>`)
4. In-process ball simulator driving the always-live `demo` match (looping T10 cycles with strictly monotonic `seq`)

```mermaid
flowchart LR
    Phone["Mobile / Web Client (React + Vite)"]
    API["Express REST API (/api/*)"]
    WS["WebSocket Hub (/ws)"]
    Sim["Ball Simulator (3s loop)"]
    DB[("Postgres / SQLite")]
    AI["AI Layer (Gemini / Groq / OpenRouter + Guardrails)"]

    Phone -- "HTTPS JSON + Bearer JWT" --> API
    Phone <-- "WSS live balls, chat, leaderboard" --> WS
    Sim -- "1. Persist ball (monotonic seq)" --> DB
    Sim -- "2. Immediate fan-out (<10ms)" --> WS
    Sim -. "3. Async commentary (non-blocking)" .-> AI
    AI -. "4. Update DB + broadcast commentary" .-> WS
    API --> DB
    API --> AI
    WS -- "Replay balls WHERE seq > since" --> DB
```

## Data Model

Five normalized tables (identical schema in PostgreSQL and SQLite):

- **`users`**: `id`, `email` (UNIQUE), `password_hash` (`salt:scrypt`), `name`, `role` (`fan` | `admin`), `created_at`
- **`matches`**: `id` (`demo`), `title`, `format`, `overs_per_innings`, teams, `status`, `current_cycle`, `current_innings`, `last_seq`, `toss_summary`
- **`balls`**: `match_id`, `cycle`, `seq` (`UNIQUE(match_id, seq)`), `innings`, `over_num`, `ball_in_over`, `legal_ball_count`, `is_legal`, `batter`, `bowler`, `non_striker`, `runs_batter`, `runs_extra`, `total_runs`, `extra_type`, `is_wicket`, `wicket_type`, `dismissed_player`, `outcome_label`, `commentary`, `commentary_source`
- **`predictions`**: `id`, `match_id`, `cycle`, `user_id`, `innings`, `over_num`, `bucket` (`0-5` | `6-10` | `11+`), `status`, `actual_runs`, `actual_bucket`, `points` — enforced by **`UNIQUE(match_id, cycle, user_id, innings, over_num)`**
- **`chat_messages`**: `id`, `match_id`, `user_id`, `user_name`, `text`, `created_at`

## Key Design Decisions & Walkthrough Topics

### 1. How a reconnecting fan never misses (or duplicates) a ball
When a client reconnects to `/ws?matchId=demo&since=42`:
1. The hub **immediately** registers the socket in the match room with `replaying = true` and a per-socket `pendingQueue`.
2. It queries `SELECT * FROM balls WHERE match_id = ? AND seq > 42 ORDER BY seq ASC`.
3. Every missed ball is streamed in order, tracking `highestSeq`.
4. It sends `{ "type": "replay_done", "lastSeq": highestSeq }`.
5. It drains `pendingQueue`, **dropping any ball with `seq <= highestSeq`**. This prevents the classic race condition where a live ball arrives while the replay DB query is still running.
6. It sets `replaying = false` so subsequent live balls go directly to the socket.

When the `demo` match completes a game and loops back to a new game, **`current_cycle` increments while `seq` stays strictly monotonically increasing forever**. A client reconnecting with an older `since` still receives every subsequent ball without sequence collisions or resets.

### 2. How we stop the AI from inventing stats
- **Never compute stats inside the LLM.** `server/cricket.js` computes the exact scoreboard, batting/bowling tables, extras, and fall of wickets deterministically from persisted ball rows.
- **Pre-LLM scope gate:** Clearly out-of-scope questions (weather, salaries, career records, future match winners) are refused immediately.
- **Strict grounding prompt:** The LLM receives only the compact JSON stats snapshot (`MATCH_DATA`) and is instructed to respond with `REFUSE:` if the question cannot be answered from it.
- **Post-LLM numeric guardrail:** Every number extracted from the LLM reply is checked against the set of numbers present in `MATCH_DATA`. If any ungrounded number appears, the LLM response is discarded and replaced with the verified deterministic answer.
- **Zero-blocking commentary:** Ball commentary runs asynchronously *after* the ball is saved and broadcast, then emits a separate `{ "type": "commentary", "seq", "commentary" }` patch. Even a slow or failing LLM can never delay live score updates.

### 3. Trade-offs
- **Single-origin Node server vs split Vercel + backend:** Serving the SPA, API, and WebSocket from one Node process eliminates CORS issues, simplifies health checks, and guarantees `/api` and `/ws` stay up together on one free-tier container.
- **Built-in `node:sqlite` fallback + Postgres (`DATABASE_URL`):** Zero-friction local setup and instant in-memory contract tests, while supporting durable Postgres in production with zero route-layer changes.
- **Rule-based + LLM moderation:** Instant deterministic regex checks catch profanity/slurs/threats/spam in <1ms (even with no LLM key or quota exhaustion), while optional LLM moderation catches nuanced harassment.

### 4. What breaks first at 100,000 concurrent fans (and how to scale)
1. **Single Node event loop / socket memory:** 100k TLS WebSocket connections on one container exhaust file descriptors (`ulimit -n`), RAM (~2–5 GB for buffers), and CPU during `JSON.stringify` + broadcast loops.
   - *Fix:* Run multiple stateless WS gateway nodes behind a load balancer (ALB / Nginx / Cloudflare) and broadcast via **Redis Pub/Sub** (or NATS/Kafka). Pre-serialize the JSON frame once per room per ball (already done in `wsHub.js`) and fan out in batches.
2. **Database read storms on reconnect:** After a brief mobile network blip or wicket spike, tens of thousands of fans reconnect at once and hit `SELECT * FROM balls WHERE seq > ?`.
   - *Fix:* Cache the last 200 balls per match in **Redis Streams / Sorted Set** (or in-memory ring buffer per gateway) so replay reads never hit Postgres during spikes; use Postgres only as the cold source of truth.
3. **In-memory rate limiting:** The current `Map`-based sliding window limiter (`server/rateLimit.js`) is per-process.
   - *Fix:* Move chat rate limits to Redis (`INCR` + `EXPIRE` or Lua sliding window) so limits hold across all gateway nodes.
4. **Broadcast amplification for non-critical events:** Chat bursts and leaderboard recalculations at 100k users become noisy.
   - *Fix:* Throttle/coalesce chat fan-out (e.g., max 100ms batches) and push leaderboard updates only on over completion (already done) with CDN-cached snapshots for `GET /leaderboard`.
