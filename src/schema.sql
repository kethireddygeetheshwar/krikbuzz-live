CREATE TABLE IF NOT EXISTS users (
 id uuid PRIMARY KEY, email text UNIQUE NOT NULL, name text NOT NULL,
 hash text NOT NULL, role text NOT NULL DEFAULT 'fan' CHECK(role IN ('fan','admin')),
 created_at timestamptz DEFAULT now()
);
CREATE TABLE IF NOT EXISTS matches (
 id text PRIMARY KEY, state jsonb NOT NULL, seq int NOT NULL DEFAULT 0, version bigint DEFAULT 0,
 status text DEFAULT 'live', created_at timestamptz DEFAULT now(), updated_at timestamptz DEFAULT now(),
 due timestamptz DEFAULT now()
);
CREATE TABLE IF NOT EXISTS innings (
 match text REFERENCES matches, round int, inning int CHECK(inning IN(1,2)), batting text, bowling text,
 target int, finished boolean DEFAULT false, PRIMARY KEY(match,round,inning)
);
CREATE TABLE IF NOT EXISTS balls (
 match text, seq int, round int NOT NULL, inning int NOT NULL, over_no int NOT NULL,
 delivery jsonb NOT NULL, created_at timestamptz DEFAULT now(), PRIMARY KEY(match,seq),
 FOREIGN KEY(match,round,inning) REFERENCES innings,
 CHECK(seq=(delivery->>'seq')::int)
);
CREATE INDEX IF NOT EXISTS by_over ON balls(match,round,inning,over_no);
CREATE TABLE IF NOT EXISTS predictions (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, fan uuid REFERENCES users NOT NULL,
 match text REFERENCES matches NOT NULL, round int NOT NULL, inning int NOT NULL CHECK(inning IN(1,2)),
 over_no int NOT NULL CHECK(over_no BETWEEN 1 AND 20), bucket text NOT NULL CHECK(bucket IN('0-5','6-10','11+')),
 points int CHECK(points IN(0,3,10)), actual int, voided boolean DEFAULT false,
 created_at timestamptz DEFAULT now(), scored_at timestamptz,
 UNIQUE(fan,match,round,inning,over_no)
);
CREATE INDEX IF NOT EXISTS settling ON predictions(match,round,inning,over_no) WHERE points IS NULL;
CREATE TABLE IF NOT EXISTS chat (
 id int GENERATED ALWAYS AS IDENTITY PRIMARY KEY, fan uuid REFERENCES users, match text REFERENCES matches,
 body text NOT NULL, moderation text NOT NULL, created_at timestamptz DEFAULT clock_timestamp()
);
CREATE INDEX IF NOT EXISTS chat_history ON chat(match,id);
CREATE TABLE IF NOT EXISTS attempts (fan uuid REFERENCES users, sent timestamptz DEFAULT clock_timestamp(), blocked boolean DEFAULT false, id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY);
CREATE INDEX IF NOT EXISTS throttling ON attempts(fan,sent);
CREATE TABLE IF NOT EXISTS commentary (
 match text, seq int, body text, status text DEFAULT 'pending', created_at timestamptz DEFAULT now(),
 lease timestamptz DEFAULT now(), PRIMARY KEY(match,seq), FOREIGN KEY(match,seq) REFERENCES balls
);
CREATE INDEX IF NOT EXISTS jobs ON commentary(lease) WHERE status='pending';
CREATE TABLE IF NOT EXISTS events (version bigint PRIMARY KEY, payload jsonb NOT NULL);
CREATE TABLE IF NOT EXISTS summaries (
 seq int PRIMARY KEY, round int, team text, facts jsonb NOT NULL, status text DEFAULT 'pending', lease timestamptz DEFAULT now()
);
