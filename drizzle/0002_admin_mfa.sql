ALTER TABLE sessions ADD COLUMN mfa_verified boolean NOT NULL DEFAULT false;
--> statement-breakpoint
CREATE TABLE admin_factors (
 user_id integer PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
 secret text NOT NULL,
 last_step integer NOT NULL,
 recovery text[] NOT NULL
);
--> statement-breakpoint
CREATE TABLE admin_challenges (
 id text PRIMARY KEY,
 user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 binding text NOT NULL,
 setup text,
 expires_at timestamptz NOT NULL
);
