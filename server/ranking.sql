CREATE TABLE IF NOT EXISTS ranking_runs (
  token_hash text PRIMARY KEY,
  season integer NOT NULL,
  nickname text NOT NULL,
  revision integer NOT NULL DEFAULT 0,
  days integer NOT NULL DEFAULT 0 CHECK (days >= 0),
  correct integer NOT NULL DEFAULT 0 CHECK (correct >= 0),
  state jsonb NOT NULL,
  scored_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS ranking_runs_scores_idx
  ON ranking_runs (season, lower(nickname), days DESC, correct DESC, scored_at, token_hash)
  WHERE correct > 0;
