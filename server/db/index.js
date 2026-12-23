import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import pg from 'pg';
import { config } from '../config.js';
import { SQLITE_SCHEMA, POSTGRES_SCHEMA } from './schema.js';

const { Pool } = pg;

function toPlain(row) {
  if (!row) return null;
  return { ...row };
}

function iso(val) {
  if (!val) return null;
  if (val instanceof Date) return val.toISOString();
  return String(val);
}

function mapUser(row) {
  if (!row) return null;
  const r = toPlain(row);
  return {
    id: r.id,
    email: r.email,
    passwordHash: r.password_hash,
    name: r.name,
    role: r.role,
    createdAt: iso(r.created_at),
  };
}

function mapPublicUser(user) {
  if (!user) return null;
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    createdAt: user.createdAt,
  };
}

function mapMatch(row) {
  if (!row) return null;
  const r = toPlain(row);
  return {
    id: r.id,
    title: r.title,
    shortTitle: r.short_title,
    venue: r.venue,
    format: r.format,
    oversPerInnings: Number(r.overs_per_innings),
    teamA: { name: r.team_a_name, code: r.team_a_code, color: r.team_a_color },
    teamB: { name: r.team_b_name, code: r.team_b_code, color: r.team_b_color },
    status: r.status,
    currentCycle: Number(r.current_cycle),
    currentInnings: Number(r.current_innings),
    lastSeq: Number(r.last_seq),
    tossSummary: r.toss_summary,
    createdAt: iso(r.created_at),
    updatedAt: iso(r.updated_at),
  };
}

function mapBall(row) {
  if (!row) return null;
  const r = toPlain(row);
  return {
    seq: Number(r.seq),
    matchId: r.match_id,
    cycle: Number(r.cycle),
    innings: Number(r.innings),
    over: Number(r.over_num),
    ballInOver: Number(r.ball_in_over),
    legalBallCount: Number(r.legal_ball_count),
    isLegal: Boolean(r.is_legal),
    batter: r.batter,
    bowler: r.bowler,
    nonStriker: r.non_striker,
    runsBatter: Number(r.runs_batter),
    runsExtra: Number(r.runs_extra),
    totalRuns: Number(r.total_runs),
    extraType: r.extra_type || null,
    isWicket: Boolean(r.is_wicket),
    wicketType: r.wicket_type || null,
    dismissedPlayer: r.dismissed_player || null,
    outcomeLabel: r.outcome_label,
    commentary: r.commentary || '',
    commentarySource: r.commentary_source || 'pending',
    createdAt: iso(r.created_at),
  };
}

function mapPrediction(row) {
  if (!row) return null;
  const r = toPlain(row);
  return {
    id: r.id,
    matchId: r.match_id,
    cycle: Number(r.cycle),
    userId: r.user_id,
    innings: Number(r.innings),
    over: Number(r.over_num),
    bucket: r.bucket,
    status: r.status,
    actualRuns: r.actual_runs === null || r.actual_runs === undefined ? null : Number(r.actual_runs),
    actualBucket: r.actual_bucket || null,
    points: r.points === null || r.points === undefined ? null : Number(r.points),
    createdAt: iso(r.created_at),
    settledAt: iso(r.settled_at),
  };
}

function mapChat(row) {
  if (!row) return null;
  const r = toPlain(row);
  return {
    id: r.id,
    matchId: r.match_id,
    userId: r.user_id,
    userName: r.user_name,
    text: r.text,
    createdAt: iso(r.created_at),
  };
}

function mapSummary(row) {
  if (!row) return null;
  const r = toPlain(row);
  let highlights = [];
  try {
    highlights = JSON.parse(r.highlights_json || '[]');
  } catch {
    highlights = [];
  }
  return {
    id: r.id,
    matchId: r.match_id,
    cycle: Number(r.cycle),
    innings: Number(r.innings),
    teamCode: r.team_code,
    teamName: r.team_name,
    runs: Number(r.runs),
    wickets: Number(r.wickets),
    overs: r.overs,
    highlights,
    source: r.source || 'deterministic',
    createdAt: iso(r.created_at),
  };
}

export { mapPublicUser };

export async function createDatabase(options = {}) {
  const databaseUrl = options.databaseUrl ?? config.databaseUrl;
  const sqlitePath = options.sqlitePath ?? config.sqlitePath;

  if (databaseUrl) {
    const pool = new Pool({
      connectionString: databaseUrl,
      ssl: databaseUrl.includes('localhost') || databaseUrl.includes('127.0.0.1')
        ? false
        : { rejectUnauthorized: false },
    });
    await pool.query(POSTGRES_SCHEMA);

    return {
      kind: 'postgres',
      async close() {
        await pool.end();
      },
      async findUserByEmail(email) {
        const res = await pool.query('SELECT * FROM users WHERE email = $1', [email.toLowerCase()]);
        return mapUser(res.rows[0]);
      },
      async findUserById(id) {
        const res = await pool.query('SELECT * FROM users WHERE id = $1', [id]);
        return mapUser(res.rows[0]);
      },
      async createUser({ id, email, passwordHash, name, role = 'fan' }) {
        const res = await pool.query(
          `INSERT INTO users (id, email, password_hash, name, role, created_at)
           VALUES ($1, $2, $3, $4, $5, NOW()) RETURNING *`,
          [id, email.toLowerCase(), passwordHash, name, role]
        );
        return mapUser(res.rows[0]);
      },
      async listMatches() {
        const res = await pool.query('SELECT * FROM matches ORDER BY id ASC');
        return res.rows.map(mapMatch);
      },
      async getMatch(id) {
        const res = await pool.query('SELECT * FROM matches WHERE id = $1', [id]);
        return mapMatch(res.rows[0]);
      },
      async upsertMatch(m) {
        const res = await pool.query(
          `INSERT INTO matches (
            id, title, short_title, venue, format, overs_per_innings,
            team_a_name, team_a_code, team_a_color,
            team_b_name, team_b_code, team_b_color,
            status, current_cycle, current_innings, last_seq, toss_summary,
            created_at, updated_at
          ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,NOW(),NOW())
          ON CONFLICT (id) DO NOTHING
          RETURNING *`,
          [
            m.id, m.title, m.shortTitle, m.venue, m.format, m.oversPerInnings,
            m.teamA.name, m.teamA.code, m.teamA.color,
            m.teamB.name, m.teamB.code, m.teamB.color,
            m.status || 'live', m.currentCycle || 1, m.currentInnings || 1, m.lastSeq || 0,
            m.tossSummary,
          ]
        );
        if (res.rows[0]) return mapMatch(res.rows[0]);
        return this.getMatch(m.id);
      },
      async updateMatchState(id, { status, currentCycle, currentInnings, lastSeq }) {
        const sets = ['updated_at = NOW()'];
        const vals = [];
        let i = 1;
        if (status !== undefined) { sets.push(`status = $${i++}`); vals.push(status); }
        if (currentCycle !== undefined) { sets.push(`current_cycle = $${i++}`); vals.push(currentCycle); }
        if (currentInnings !== undefined) { sets.push(`current_innings = $${i++}`); vals.push(currentInnings); }
        if (lastSeq !== undefined) { sets.push(`last_seq = $${i++}`); vals.push(lastSeq); }
        vals.push(id);
        const res = await pool.query(
          `UPDATE matches SET ${sets.join(', ')} WHERE id = $${i} RETURNING *`,
          vals
        );
        return mapMatch(res.rows[0]);
      },
      async insertBall(b) {
        const client = await pool.connect();
        try {
          await client.query('BEGIN');
          const res = await client.query(
            `INSERT INTO balls (
              match_id, cycle, seq, innings, over_num, ball_in_over, legal_ball_count, is_legal,
              batter, bowler, non_striker, runs_batter, runs_extra, total_runs, extra_type,
              is_wicket, wicket_type, dismissed_player, outcome_label, commentary, commentary_source, created_at
            ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,NOW())
            RETURNING *`,
            [
              b.matchId, b.cycle, b.seq, b.innings, b.over, b.ballInOver, b.legalBallCount, Boolean(b.isLegal),
              b.batter, b.bowler, b.nonStriker, b.runsBatter, b.runsExtra, b.totalRuns, b.extraType || null,
              Boolean(b.isWicket), b.wicketType || null, b.dismissedPlayer || null, b.outcomeLabel,
              b.commentary || '', b.commentarySource || 'pending',
            ]
          );
          await client.query(
            `UPDATE matches SET last_seq = $1, current_innings = $2, updated_at = NOW() WHERE id = $3`,
            [b.seq, b.innings, b.matchId]
          );
          await client.query('COMMIT');
          return mapBall(res.rows[0]);
        } catch (err) {
          await client.query('ROLLBACK');
          throw err;
        } finally {
          client.release();
        }
      },
      async updateBallCommentary(matchId, seq, commentary, source) {
        const res = await pool.query(
          `UPDATE balls SET commentary = $1, commentary_source = $2
           WHERE match_id = $3 AND seq = $4 RETURNING *`,
          [commentary, source, matchId, seq]
        );
        return mapBall(res.rows[0]);
      },
      async getBallsSince(matchId, sinceSeq = 0, limit = 500) {
        const res = await pool.query(
          `SELECT * FROM balls WHERE match_id = $1 AND seq > $2 ORDER BY seq ASC LIMIT $3`,
          [matchId, sinceSeq, limit]
        );
        return res.rows.map(mapBall);
      },
      async getCycleBalls(matchId, cycle) {
        const res = await pool.query(
          `SELECT * FROM balls WHERE match_id = $1 AND cycle = $2 ORDER BY seq ASC`,
          [matchId, cycle]
        );
        return res.rows.map(mapBall);
      },
      async getOverBalls(matchId, cycle, innings, overNum) {
        const res = await pool.query(
          `SELECT * FROM balls WHERE match_id = $1 AND cycle = $2 AND innings = $3 AND over_num = $4 ORDER BY seq ASC`,
          [matchId, cycle, innings, overNum]
        );
        return res.rows.map(mapBall);
      },
      async createPrediction({ id, matchId, cycle, userId, innings, over, bucket }) {
        const res = await pool.query(
          `INSERT INTO predictions (id, match_id, cycle, user_id, innings, over_num, bucket, status, created_at)
           VALUES ($1,$2,$3,$4,$5,$6,$7,'pending',NOW()) RETURNING *`,
          [id, matchId, cycle, userId, innings, over, bucket]
        );
        return mapPrediction(res.rows[0]);
      },
      async getUserPredictions(matchId, cycle, userId) {
        const res = await pool.query(
          `SELECT * FROM predictions WHERE match_id = $1 AND cycle = $2 AND user_id = $3
           ORDER BY innings DESC, over_num DESC`,
          [matchId, cycle, userId]
        );
        return res.rows.map(mapPrediction);
      },
      async getPendingPredictionsForOver(matchId, cycle, innings, overNum) {
        const res = await pool.query(
          `SELECT * FROM predictions
           WHERE match_id = $1 AND cycle = $2 AND innings = $3 AND over_num = $4 AND status = 'pending'`,
          [matchId, cycle, innings, overNum]
        );
        return res.rows.map(mapPrediction);
      },
      async settlePrediction(id, { actualRuns, actualBucket, points }) {
        const res = await pool.query(
          `UPDATE predictions
           SET status = 'settled', actual_runs = $1, actual_bucket = $2, points = $3, settled_at = NOW()
           WHERE id = $4 RETURNING *`,
          [actualRuns, actualBucket, points, id]
        );
        return mapPrediction(res.rows[0]);
      },
      async getLeaderboard(matchId, cycle) {
        const res = await pool.query(
          `SELECT
             p.user_id,
             u.name,
             COALESCE(SUM(CASE WHEN p.status = 'settled' THEN p.points ELSE 0 END), 0)::int AS points,
             COUNT(*)::int AS predictions,
             SUM(CASE WHEN p.status = 'settled' AND p.points = 10 THEN 1 ELSE 0 END)::int AS exact_hits,
             SUM(CASE WHEN p.status = 'settled' AND p.points = 3 THEN 1 ELSE 0 END)::int AS adjacent_hits,
             SUM(CASE WHEN p.status = 'settled' THEN 1 ELSE 0 END)::int AS settled_count
           FROM predictions p
           JOIN users u ON u.id = p.user_id
           WHERE p.match_id = $1 AND p.cycle = $2
           GROUP BY p.user_id, u.name
           ORDER BY points DESC, exact_hits DESC, u.name ASC
           LIMIT 50`,
          [matchId, cycle]
        );
        return res.rows.map((r, idx) => ({
          rank: idx + 1,
          userId: r.user_id,
          name: r.name,
          points: Number(r.points),
          predictions: Number(r.predictions),
          settledCount: Number(r.settled_count),
          exactHits: Number(r.exact_hits),
          adjacentHits: Number(r.adjacent_hits),
        }));
      },
      async insertChatMessage({ id, matchId, userId, userName, text }) {
        const res = await pool.query(
          `INSERT INTO chat_messages (id, match_id, user_id, user_name, text, created_at)
           VALUES ($1,$2,$3,$4,$5,NOW()) RETURNING *`,
          [id, matchId, userId, userName, text]
        );
        return mapChat(res.rows[0]);
      },
      async getRecentChat(matchId, limit = 60) {
        const res = await pool.query(
          `SELECT * FROM (
             SELECT * FROM chat_messages WHERE match_id = $1 ORDER BY created_at DESC LIMIT $2
           ) sub ORDER BY created_at ASC`,
          [matchId, limit]
        );
        return res.rows.map(mapChat);
      },
      async saveInningsSummary(s) {
        const res = await pool.query(
          `INSERT INTO innings_summaries (
             id, match_id, cycle, innings, team_code, team_name, runs, wickets, overs, highlights_json, source, created_at
           ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,NOW())
           ON CONFLICT (match_id, cycle, innings)
           DO UPDATE SET highlights_json = EXCLUDED.highlights_json, source = EXCLUDED.source
           RETURNING *`,
          [
            s.id, s.matchId, s.cycle, s.innings, s.teamCode, s.teamName,
            s.runs, s.wickets, s.overs, JSON.stringify(s.highlights || []), s.source || 'deterministic',
          ]
        );
        return mapSummary(res.rows[0]);
      },
      async getInningsSummaries(matchId, cycle) {
        const res = await pool.query(
          `SELECT * FROM innings_summaries WHERE match_id = $1 AND cycle = $2 ORDER BY innings ASC`,
          [matchId, cycle]
        );
        return res.rows.map(mapSummary);
      },
    };
  }

  // SQLite fallback (zero-setup via Node built-in node:sqlite)
  if (sqlitePath !== ':memory:') {
    fs.mkdirSync(path.dirname(sqlitePath), { recursive: true });
  }
  const db = new DatabaseSync(sqlitePath);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec(SQLITE_SCHEMA);

  const stmts = {
    findUserByEmail: db.prepare('SELECT * FROM users WHERE email = ?'),
    findUserById: db.prepare('SELECT * FROM users WHERE id = ?'),
    insertUser: db.prepare(
      `INSERT INTO users (id, email, password_hash, name, role, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`
    ),
    listMatches: db.prepare('SELECT * FROM matches ORDER BY id ASC'),
    getMatch: db.prepare('SELECT * FROM matches WHERE id = ?'),
    insertMatch: db.prepare(
      `INSERT OR IGNORE INTO matches (
        id, title, short_title, venue, format, overs_per_innings,
        team_a_name, team_a_code, team_a_color,
        team_b_name, team_b_code, team_b_color,
        status, current_cycle, current_innings, last_seq, toss_summary,
        created_at, updated_at
      ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`
    ),
    insertBall: db.prepare(
      `INSERT INTO balls (
        match_id, cycle, seq, innings, over_num, ball_in_over, legal_ball_count, is_legal,
        batter, bowler, non_striker, runs_batter, runs_extra, total_runs, extra_type,
        is_wicket, wicket_type, dismissed_player, outcome_label, commentary, commentary_source, created_at
      ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`
    ),
    updateMatchSeq: db.prepare(
      `UPDATE matches SET last_seq = ?, current_innings = ?, updated_at = ? WHERE id = ?`
    ),
    updateBallCommentary: db.prepare(
      `UPDATE balls SET commentary = ?, commentary_source = ? WHERE match_id = ? AND seq = ?`
    ),
    getBallByMatchSeq: db.prepare(`SELECT * FROM balls WHERE match_id = ? AND seq = ?`),
    getBallsSince: db.prepare(
      `SELECT * FROM balls WHERE match_id = ? AND seq > ? ORDER BY seq ASC LIMIT ?`
    ),
    getCycleBalls: db.prepare(
      `SELECT * FROM balls WHERE match_id = ? AND cycle = ? ORDER BY seq ASC`
    ),
    getOverBalls: db.prepare(
      `SELECT * FROM balls WHERE match_id = ? AND cycle = ? AND innings = ? AND over_num = ? ORDER BY seq ASC`
    ),
    insertPrediction: db.prepare(
      `INSERT INTO predictions (id, match_id, cycle, user_id, innings, over_num, bucket, status, created_at)
       VALUES (?,?,?,?,?,?,?,'pending',?)`
    ),
    getPredictionById: db.prepare(`SELECT * FROM predictions WHERE id = ?`),
    getUserPredictions: db.prepare(
      `SELECT * FROM predictions WHERE match_id = ? AND cycle = ? AND user_id = ?
       ORDER BY innings DESC, over_num DESC`
    ),
    getPendingPredictionsForOver: db.prepare(
      `SELECT * FROM predictions
       WHERE match_id = ? AND cycle = ? AND innings = ? AND over_num = ? AND status = 'pending'`
    ),
    settlePrediction: db.prepare(
      `UPDATE predictions
       SET status = 'settled', actual_runs = ?, actual_bucket = ?, points = ?, settled_at = ?
       WHERE id = ?`
    ),
    getLeaderboard: db.prepare(
      `SELECT
         p.user_id,
         u.name,
         COALESCE(SUM(CASE WHEN p.status = 'settled' THEN p.points ELSE 0 END), 0) AS points,
         COUNT(*) AS predictions,
         SUM(CASE WHEN p.status = 'settled' AND p.points = 10 THEN 1 ELSE 0 END) AS exact_hits,
         SUM(CASE WHEN p.status = 'settled' AND p.points = 3 THEN 1 ELSE 0 END) AS adjacent_hits,
         SUM(CASE WHEN p.status = 'settled' THEN 1 ELSE 0 END) AS settled_count
       FROM predictions p
       JOIN users u ON u.id = p.user_id
       WHERE p.match_id = ? AND p.cycle = ?
       GROUP BY p.user_id, u.name
       ORDER BY points DESC, exact_hits DESC, u.name ASC
       LIMIT 50`
    ),
    insertChat: db.prepare(
      `INSERT INTO chat_messages (id, match_id, user_id, user_name, text, created_at)
       VALUES (?,?,?,?,?,?)`
    ),
    getRecentChat: db.prepare(
      `SELECT * FROM (
         SELECT * FROM chat_messages WHERE match_id = ? ORDER BY created_at DESC LIMIT ?
       ) sub ORDER BY created_at ASC`
    ),
    upsertSummary: db.prepare(
      `INSERT INTO innings_summaries (
         id, match_id, cycle, innings, team_code, team_name, runs, wickets, overs, highlights_json, source, created_at
       ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)
       ON CONFLICT(match_id, cycle, innings)
       DO UPDATE SET highlights_json = excluded.highlights_json, source = excluded.source`
    ),
    getSummaries: db.prepare(
      `SELECT * FROM innings_summaries WHERE match_id = ? AND cycle = ? ORDER BY innings ASC`
    ),
  };

  return {
    kind: 'sqlite',
    async close() {
      db.close();
    },
    async findUserByEmail(email) {
      return mapUser(stmts.findUserByEmail.get(email.toLowerCase()));
    },
    async findUserById(id) {
      return mapUser(stmts.findUserById.get(id));
    },
    async createUser({ id, email, passwordHash, name, role = 'fan' }) {
      const now = new Date().toISOString();
      stmts.insertUser.run(id, email.toLowerCase(), passwordHash, name, role, now);
      return mapUser(stmts.findUserById.get(id));
    },
    async listMatches() {
      return stmts.listMatches.all().map(mapMatch);
    },
    async getMatch(id) {
      return mapMatch(stmts.getMatch.get(id));
    },
    async upsertMatch(m) {
      const now = new Date().toISOString();
      stmts.insertMatch.run(
        m.id, m.title, m.shortTitle, m.venue, m.format, m.oversPerInnings,
        m.teamA.name, m.teamA.code, m.teamA.color,
        m.teamB.name, m.teamB.code, m.teamB.color,
        m.status || 'live', m.currentCycle || 1, m.currentInnings || 1, m.lastSeq || 0,
        m.tossSummary, now, now
      );
      return mapMatch(stmts.getMatch.get(m.id));
    },
    async updateMatchState(id, { status, currentCycle, currentInnings, lastSeq }) {
      const sets = ['updated_at = ?'];
      const vals = [new Date().toISOString()];
      if (status !== undefined) { sets.push('status = ?'); vals.push(status); }
      if (currentCycle !== undefined) { sets.push('current_cycle = ?'); vals.push(currentCycle); }
      if (currentInnings !== undefined) { sets.push('current_innings = ?'); vals.push(currentInnings); }
      if (lastSeq !== undefined) { sets.push('last_seq = ?'); vals.push(lastSeq); }
      vals.push(id);
      db.prepare(`UPDATE matches SET ${sets.join(', ')} WHERE id = ?`).run(...vals);
      return mapMatch(stmts.getMatch.get(id));
    },
    async insertBall(b) {
      const now = new Date().toISOString();
      db.exec('BEGIN');
      try {
        stmts.insertBall.run(
          b.matchId, b.cycle, b.seq, b.innings, b.over, b.ballInOver, b.legalBallCount,
          b.isLegal ? 1 : 0, b.batter, b.bowler, b.nonStriker,
          b.runsBatter, b.runsExtra, b.totalRuns, b.extraType || null,
          b.isWicket ? 1 : 0, b.wicketType || null, b.dismissedPlayer || null,
          b.outcomeLabel, b.commentary || '', b.commentarySource || 'pending', now
        );
        stmts.updateMatchSeq.run(b.seq, b.innings, now, b.matchId);
        db.exec('COMMIT');
        return mapBall(stmts.getBallByMatchSeq.get(b.matchId, b.seq));
      } catch (err) {
        db.exec('ROLLBACK');
        throw err;
      }
    },
    async updateBallCommentary(matchId, seq, commentary, source) {
      stmts.updateBallCommentary.run(commentary, source, matchId, seq);
      return mapBall(stmts.getBallByMatchSeq.get(matchId, seq));
    },
    async getBallsSince(matchId, sinceSeq = 0, limit = 500) {
      return stmts.getBallsSince.all(matchId, sinceSeq, limit).map(mapBall);
    },
    async getCycleBalls(matchId, cycle) {
      return stmts.getCycleBalls.all(matchId, cycle).map(mapBall);
    },
    async getOverBalls(matchId, cycle, innings, overNum) {
      return stmts.getOverBalls.all(matchId, cycle, innings, overNum).map(mapBall);
    },
    async createPrediction({ id, matchId, cycle, userId, innings, over, bucket }) {
      const now = new Date().toISOString();
      stmts.insertPrediction.run(id, matchId, cycle, userId, innings, over, bucket, now);
      return mapPrediction(stmts.getPredictionById.get(id));
    },
    async getUserPredictions(matchId, cycle, userId) {
      return stmts.getUserPredictions.all(matchId, cycle, userId).map(mapPrediction);
    },
    async getPendingPredictionsForOver(matchId, cycle, innings, overNum) {
      return stmts.getPendingPredictionsForOver.all(matchId, cycle, innings, overNum).map(mapPrediction);
    },
    async settlePrediction(id, { actualRuns, actualBucket, points }) {
      const now = new Date().toISOString();
      stmts.settlePrediction.run(actualRuns, actualBucket, points, now, id);
      return mapPrediction(stmts.getPredictionById.get(id));
    },
    async getLeaderboard(matchId, cycle) {
      return stmts.getLeaderboard.all(matchId, cycle).map((r, idx) => ({
        rank: idx + 1,
        userId: r.user_id,
        name: r.name,
        points: Number(r.points),
        predictions: Number(r.predictions),
        settledCount: Number(r.settled_count),
        exactHits: Number(r.exact_hits),
        adjacentHits: Number(r.adjacent_hits),
      }));
    },
    async insertChatMessage({ id, matchId, userId, userName, text }) {
      const now = new Date().toISOString();
      stmts.insertChat.run(id, matchId, userId, userName, text, now);
      return { id, matchId, userId, userName, text, createdAt: now };
    },
    async getRecentChat(matchId, limit = 60) {
      return stmts.getRecentChat.all(matchId, limit).map(mapChat);
    },
    async saveInningsSummary(s) {
      const now = new Date().toISOString();
      stmts.upsertSummary.run(
        s.id, s.matchId, s.cycle, s.innings, s.teamCode, s.teamName,
        s.runs, s.wickets, s.overs, JSON.stringify(s.highlights || []), s.source || 'deterministic', now
      );
      const list = stmts.getSummaries.all(s.matchId, s.cycle).map(mapSummary);
      return list.find((item) => item.innings === s.innings) || null;
    },
    async getInningsSummaries(matchId, cycle) {
      return stmts.getSummaries.all(matchId, cycle).map(mapSummary);
    },
  };
}
