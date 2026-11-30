CREATE TABLE IF NOT EXISTS players (
  id TEXT PRIMARY KEY,
  label TEXT NOT NULL,
  total INTEGER NOT NULL DEFAULT 0 CHECK(total >= 0),
  days INTEGER NOT NULL DEFAULT 0 CHECK(days >= 0)
);

CREATE INDEX IF NOT EXISTS players_rank ON players(total DESC, id ASC) WHERE days > 0;

CREATE TABLE IF NOT EXISTS daily_results (
  player_id TEXT NOT NULL REFERENCES players(id),
  day TEXT NOT NULL,
  points INTEGER NOT NULL CHECK(points BETWEEN 10 AND 110),
  PRIMARY KEY (player_id, day)
);

CREATE TRIGGER IF NOT EXISTS accumulate_daily_result
AFTER INSERT ON daily_results
BEGIN
  UPDATE players SET total = total + NEW.points, days = days + 1 WHERE id = NEW.player_id;
END;
