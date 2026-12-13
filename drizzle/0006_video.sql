ALTER TABLE testimonies
 ADD COLUMN video_status text NOT NULL DEFAULT 'none',
 ADD COLUMN video_attempts integer NOT NULL DEFAULT 0,
 ADD COLUMN video_due timestamptz NOT NULL DEFAULT now(),
 ADD COLUMN playback_path text NOT NULL DEFAULT '';
--> statement-breakpoint
CREATE INDEX video_due_idx ON testimonies(video_due) WHERE video_status IN ('queued','processing');
