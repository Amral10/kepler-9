CREATE TABLE IF NOT EXISTS player_feedback (
  id uuid PRIMARY KEY,
  category text NOT NULL CHECK (category IN ('bug', 'suggestion', 'other')),
  subject text NOT NULL CHECK (char_length(subject) BETWEEN 1 AND 120),
  message text NOT NULL CHECK (char_length(message) BETWEEN 1 AND 3000),
  email text CHECK (char_length(email) BETWEEN 1 AND 254),
  created_at timestamptz NOT NULL DEFAULT now()
);
