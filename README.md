# Krikbuzz Live

> **Live Demo:** https://krikbuzz-live-e90l.onrender.com  
> **Health Check:** https://krikbuzz-live-e90l.onrender.com/api/health  
> **Demo Fan Login:** `fan@krikbuzz.live` / `Fan@1234` *(or click **Try Demo Fan Account** on the login page)*

A real-time, mobile-first cricket match centre with WebSocket ball-by-ball fan-out, reconnect replay, over-run predictions, live leaderboard, AI-moderated fan chat, and strictly grounded match Q&A.

## Features Status

| Requirement | Status | Details |
| --- | --- | --- |
| **M1** Auth & roles | Done | Email/password signup & login (`scrypt` + per-user salt, JWT Bearer auth). Server enforces `fan` on public signup; `admin` required for `POST /api/matches/:id/simulate`. |
| **M2** Live feed & scorecard | Done | Monotonically sequenced deliveries stored in DB. Exact overs math (wides/no-balls excluded from legal balls), run rate, RRR, batting & bowling tables, fall of wickets. |
| **M3** Realtime & replay | Done | WebSocket hub at `/ws?matchId=<id>&since=<seq>`. Every missed ball is replayed in order before draining queued live balls (zero loss, zero duplicates). Verified with 50 concurrent clients < 1s. |
| **M4** Predictions & leaderboard | Done | Next-over bucket predictions (`0-5`, `6-10`, `11+`), locked when the over starts, DB-enforced unique constraint per fan per over, auto-scored on the 6th legal ball (`+10` exact, `+3` adjacent), live leaderboard pushed over WS. |
| **M5** Fan chat | Done | Real-time match chat, sliding-window rate limit (`5 messages / 10 seconds` → HTTP `429`), fast rule-based + optional LLM moderation (abuse → HTTP `422`). |
| **M6** Grounded AI | Done | (a) Asynchronous 1-line ball commentary generated from ball JSON only (never blocks live fan-out). (b) "Ask the match" answers strictly from DB-computed stats snapshot with post-LLM numeric guardrail & honest refusal for out-of-scope questions. |
| **M7** Product quality | Done | Mobile-first IPL night stadium UI (login/signup landing screen + match centre with 12 squads & 4 live matches), loading/empty/error states, ARIA labels, `aria-live`, keyboard focus rings, skip link. |
| **G2** AI innings summary | Done | Generates 3 grounded highlights when an innings finishes, persisted in `innings_summaries`, pushed via WebSocket & `GET /api/matches/:id/summaries`. |
| **Bonus:** PWA offline scorecard | Done | Web manifest + Service Worker (`client/public/sw.js`) + `localStorage` snapshot cache with offline status banner so the last scorecard remains readable offline. |
| **Bonus:** Wicket push alerts | Done | Opt-in browser Notification API toggle + live in-app **WICKET!** alert toast for non-replayed wickets. |
| **Bonus:** Voice Ask the Match | Done | Microphone button in Ask AI using Web Speech API (`en-IN`) to speak questions and submit directly to `/api/matches/:id/ask`. |
| Contract & unit tests | Done | `node --test` suites covering cricket math, scoring, rate limiter, moderation, AI guardrails, innings summary, all required endpoints, and 50-client WS fan-out + replay. |

## Quick Start (Local)

```bash
# 1. Install backend and frontend dependencies
npm install
npm --prefix client install

# 2. Copy environment template
cp .env.example .env

# 3. Build frontend (or run Vite dev server separately)
npm run build

# 4. Start the unified server (API + WebSocket + built UI + demo simulator)
npm start
```

Open **http://localhost:4000** in your browser.

For hot-reload development:
```bash
# Terminal 1 (API + WS on :4000)
npm run dev

# Terminal 2 (Vite dev server on :5173 with /api and /ws proxy)
npm run dev:client
```

## Environment Variables (`.env.example`)

- `PORT` — server port (default `4000`)
- `JWT_SECRET` — secret used to sign HS256 Bearer tokens (**set a strong random value in production**)
- `DATABASE_URL` — PostgreSQL connection string (Neon, Supabase, Render, etc.). Leave blank to use Node.js built-in SQLite (`SQLITE_PATH=./data/krikbuzz.db`).
- `SIMULATOR_ENABLED` / `SIMULATOR_INTERVAL_MS` — controls the always-live `demo` match simulator (default `true`, `3000` ms)
- `GEMINI_API_KEY` (or `GROQ_API_KEY` / `OPENROUTER_API_KEY`) — optional LLM key for live commentary, moderation, and Q&A. When unset or rate-limited, grounded deterministic fallback runs automatically so the live experience never breaks.

## Test Logins (Seeded on Boot)

| Role | Email | Password |
| --- | --- | --- |
| **Fan** | `fan@krikbuzz.live` | `Fan@1234` |
| **Admin** | `admin@krikbuzz.live` | `Admin@1234` |

*(You can also sign up any new fan account via the UI or `POST /api/auth/signup`.)*

## Required API & WebSocket Contract

- `GET /api/health` → `{ "status": "ok" }`
- `POST /api/auth/signup` `{ email, password, name }` → `201 { token, user }`
- `POST /api/auth/login` `{ email, password }` → `200 { token, user }`
- `GET /api/matches`
- `GET /api/matches/:id/balls?since=<seq>` → `{ "balls": [...] }`
- `WS /ws?matchId=<id>&since=<seq>` → JSON messages with `"type": "ball"` and increasing integer `"seq"`
- `POST /api/matches/:id/predictions` `{ innings, over, bucket }` (`0-5` | `6-10` | `11+`, Bearer auth)
- `GET /api/matches/:id/leaderboard`
- `POST /api/matches/:id/chat` `{ text }` (Bearer auth; `429` over 5/10s, `422` if abusive)
- `POST /api/matches/:id/ask` `{ question }` → `{ "answer": "..." }`
- `POST /api/matches/:id/simulate` (Admin Bearer auth only: `401` missing, `403` fan)

## Running Tests

```bash
# Unit tests (cricket math, prediction scoring, auth hashing, rate limiter, AI guardrails)
npm test

# End-to-end contract tests (all endpoints + 50-client WS fan-out < 1s + reconnect replay)
npm run test:contract

# Run everything
npm run test:all
```

## Deploying (Single-Origin on Render / Railway / Fly.io)

Because WebSockets require a persistent process, deploy the included `Dockerfile` (or `render.yaml` blueprint on Render). Both `/api/*`, `/ws`, and the built React frontend are served from the same origin, avoiding CORS issues and making contract testing straightforward.

## AI Usage Log

- **Used AI assistance for**: initial scaffolding of Express routes, React component layout, Tailwind styling, unit/contract test boilerplate, and drafting `ARCHITECTURE.md`.
- **Manually reviewed & verified**:
  - Cricket domain math (wides/no-balls excluded from legal balls and overs, strike rotation on odd runs and over ends, `over` locking rules).
  - Security checks (server-enforced `role: "fan"` on signup, `scrypt` + `timingSafeEqual` password verification, DB unique constraint on predictions).
  - WebSocket replay race condition (buffering concurrent live events in a per-socket `pendingQueue` during the DB replay read and deduplicating by `seq <= highestSeq`).
  - AI hallucination guardrail (post-LLM regex numeric check against the canonical DB stats snapshot before returning any LLM answer).
- **Deliberately did NOT use AI for**: scorecard arithmetic, prediction scoring/locking, rate limiting, auth/RBAC enforcement, or ball sequence generation.
