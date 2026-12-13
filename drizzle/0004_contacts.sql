ALTER TABLE testimonies ADD CONSTRAINT testimonies_encrypted
 CHECK (contact = '' OR contact ~ '^contact:v1:[A-Za-z0-9_-]{39,}$') NOT VALID;
--> statement-breakpoint
ALTER TABLE notifications ADD CONSTRAINT notifications_encrypted
 CHECK (recipient = '' OR recipient ~ '^contact:v1:[A-Za-z0-9_-]{39,}$') NOT VALID;
