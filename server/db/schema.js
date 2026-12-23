export const SQLITE_SCHEMA = `
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    name TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('fan', 'admin')) DEFAULT 'fan',
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS matches (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    short_title TEXT NOT NULL,
    venue TEXT NOT NULL,
    format TEXT NOT NULL,
    overs_per_innings INTEGER NOT NULL DEFAULT 10,
    team_a_name TEXT NOT NULL,
    team_a_code TEXT NOT NULL,
    team_a_color TEXT NOT NULL,
    team_b_name TEXT NOT NULL,
    team_b_code TEXT NOT NULL,
    team_b_color TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('live', 'paused', 'completed')) DEFAULT 'live',
    current_cycle INTEGER NOT NULL DEFAULT 1,
    current_innings INTEGER NOT NULL DEFAULT 1,
    last_seq INTEGER NOT NULL DEFAULT 0,
    toss_summary TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS balls (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    match_id TEXT NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
    cycle INTEGER NOT NULL DEFAULT 1,
    seq INTEGER NOT NULL,
    innings INTEGER NOT NULL,
    over_num INTEGER NOT NULL,
    ball_in_over INTEGER NOT NULL,
    legal_ball_count INTEGER NOT NULL,
    is_legal INTEGER NOT NULL DEFAULT 1,
    batter TEXT NOT NULL,
    bowler TEXT NOT NULL,
    non_striker TEXT NOT NULL,
    runs_batter INTEGER NOT NULL DEFAULT 0,
    runs_extra INTEGER NOT NULL DEFAULT 0,
    total_runs INTEGER NOT NULL DEFAULT 0,
    extra_type TEXT,
    is_wicket INTEGER NOT NULL DEFAULT 0,
    wicket_type TEXT,
    dismissed_player TEXT,
    outcome_label TEXT NOT NULL,
    commentary TEXT,
    commentary_source TEXT DEFAULT 'pending',
    created_at TEXT NOT NULL,
    UNIQUE(match_id, seq)
  );

  CREATE INDEX IF NOT EXISTS idx_balls_match_seq ON balls(match_id, seq);
  CREATE INDEX IF NOT EXISTS idx_balls_match_cycle ON balls(match_id, cycle, seq);

  CREATE TABLE IF NOT EXISTS predictions (
    id TEXT PRIMARY KEY,
    match_id TEXT NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
    cycle INTEGER NOT NULL DEFAULT 1,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    innings INTEGER NOT NULL,
    over_num INTEGER NOT NULL,
    bucket TEXT NOT NULL CHECK (bucket IN ('0-5', '6-10', '11+')),
    status TEXT NOT NULL CHECK (status IN ('pending', 'settled')) DEFAULT 'pending',
    actual_runs INTEGER,
    actual_bucket TEXT,
    points INTEGER,
    created_at TEXT NOT NULL,
    settled_at TEXT,
    UNIQUE(match_id, cycle, user_id, innings, over_num)
  );

  CREATE INDEX IF NOT EXISTS idx_predictions_match ON predictions(match_id, cycle, innings, over_num);
  CREATE INDEX IF NOT EXISTS idx_predictions_user ON predictions(match_id, user_id);

  CREATE TABLE IF NOT EXISTS chat_messages (
    id TEXT PRIMARY KEY,
    match_id TEXT NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    user_name TEXT NOT NULL,
    text TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_chat_match_time ON chat_messages(match_id, created_at);

  CREATE TABLE IF NOT EXISTS innings_summaries (
    id TEXT PRIMARY KEY,
    match_id TEXT NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
    cycle INTEGER NOT NULL DEFAULT 1,
    innings INTEGER NOT NULL,
    team_code TEXT NOT NULL,
    team_name TEXT NOT NULL,
    runs INTEGER NOT NULL,
    wickets INTEGER NOT NULL,
    overs TEXT NOT NULL,
    highlights_json TEXT NOT NULL,
    source TEXT NOT NULL DEFAULT 'deterministic',
    created_at TEXT NOT NULL,
    UNIQUE(match_id, cycle, innings)
  );
`;

export const POSTGRES_SCHEMA = `
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    name TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('fan', 'admin')) DEFAULT 'fan',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  );

  CREATE TABLE IF NOT EXISTS matches (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    short_title TEXT NOT NULL,
    venue TEXT NOT NULL,
    format TEXT NOT NULL,
    overs_per_innings INTEGER NOT NULL DEFAULT 10,
    team_a_name TEXT NOT NULL,
    team_a_code TEXT NOT NULL,
    team_a_color TEXT NOT NULL,
    team_b_name TEXT NOT NULL,
    team_b_code TEXT NOT NULL,
    team_b_color TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('live', 'paused', 'completed')) DEFAULT 'live',
    current_cycle INTEGER NOT NULL DEFAULT 1,
    current_innings INTEGER NOT NULL DEFAULT 1,
    last_seq INTEGER NOT NULL DEFAULT 0,
    toss_summary TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  );

  CREATE TABLE IF NOT EXISTS balls (
    id SERIAL PRIMARY KEY,
    match_id TEXT NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
    cycle INTEGER NOT NULL DEFAULT 1,
    seq INTEGER NOT NULL,
    innings INTEGER NOT NULL,
    over_num INTEGER NOT NULL,
    ball_in_over INTEGER NOT NULL,
    legal_ball_count INTEGER NOT NULL,
    is_legal BOOLEAN NOT NULL DEFAULT TRUE,
    batter TEXT NOT NULL,
    bowler TEXT NOT NULL,
    non_striker TEXT NOT NULL,
    runs_batter INTEGER NOT NULL DEFAULT 0,
    runs_extra INTEGER NOT NULL DEFAULT 0,
    total_runs INTEGER NOT NULL DEFAULT 0,
    extra_type TEXT,
    is_wicket BOOLEAN NOT NULL DEFAULT FALSE,
    wicket_type TEXT,
    dismissed_player TEXT,
    outcome_label TEXT NOT NULL,
    commentary TEXT,
    commentary_source TEXT DEFAULT 'pending',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(match_id, seq)
  );

  CREATE INDEX IF NOT EXISTS idx_balls_match_seq ON balls(match_id, seq);
  CREATE INDEX IF NOT EXISTS idx_balls_match_cycle ON balls(match_id, cycle, seq);

  CREATE TABLE IF NOT EXISTS predictions (
    id TEXT PRIMARY KEY,
    match_id TEXT NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
    cycle INTEGER NOT NULL DEFAULT 1,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    innings INTEGER NOT NULL,
    over_num INTEGER NOT NULL,
    bucket TEXT NOT NULL CHECK (bucket IN ('0-5', '6-10', '11+')),
    status TEXT NOT NULL CHECK (status IN ('pending', 'settled')) DEFAULT 'pending',
    actual_runs INTEGER,
    actual_bucket TEXT,
    points INTEGER,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    settled_at TIMESTAMPTZ,
    UNIQUE(match_id, cycle, user_id, innings, over_num)
  );

  CREATE INDEX IF NOT EXISTS idx_predictions_match ON predictions(match_id, cycle, innings, over_num);
  CREATE INDEX IF NOT EXISTS idx_predictions_user ON predictions(match_id, user_id);

  CREATE TABLE IF NOT EXISTS chat_messages (
    id TEXT PRIMARY KEY,
    match_id TEXT NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    user_name TEXT NOT NULL,
    text TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  );

  CREATE INDEX IF NOT EXISTS idx_chat_match_time ON chat_messages(match_id, created_at);

  CREATE TABLE IF NOT EXISTS innings_summaries (
    id TEXT PRIMARY KEY,
    match_id TEXT NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
    cycle INTEGER NOT NULL DEFAULT 1,
    innings INTEGER NOT NULL,
    team_code TEXT NOT NULL,
    team_name TEXT NOT NULL,
    runs INTEGER NOT NULL,
    wickets INTEGER NOT NULL,
    overs TEXT NOT NULL,
    highlights_json TEXT NOT NULL,
    source TEXT NOT NULL DEFAULT 'deterministic',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(match_id, cycle, innings)
  );
`;
