ALTER TABLE testimonies ADD COLUMN mail_locale text NOT NULL DEFAULT 'ar';
--> statement-breakpoint
ALTER TABLE notifications
 ADD COLUMN mail_status text NOT NULL DEFAULT 'stored',
 ADD COLUMN mail_attempts integer NOT NULL DEFAULT 0,
 ADD COLUMN mail_due timestamptz NOT NULL DEFAULT now();
--> statement-breakpoint
CREATE INDEX notifications_due ON notifications(mail_due) WHERE mail_status = 'queued';
