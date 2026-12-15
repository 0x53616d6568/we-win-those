ALTER TABLE media
 ADD COLUMN caption_fr text NOT NULL DEFAULT '',
 ADD COLUMN caption_en text NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE monuments
 ADD COLUMN address_fr text NOT NULL DEFAULT '',
 ADD COLUMN address_en text NOT NULL DEFAULT '';
--> statement-breakpoint
UPDATE testimonies SET reviewed_by = NULL WHERE reviewed_by IS NOT NULL AND reviewed_by NOT IN (SELECT id FROM users);
--> statement-breakpoint
ALTER TABLE testimonies ADD CONSTRAINT testimonies_reviewed_by_users_id_fk
 FOREIGN KEY (reviewed_by) REFERENCES users(id) ON DELETE SET NULL;
--> statement-breakpoint
CREATE INDEX media_martyr_idx ON media (martyr_id);
--> statement-breakpoint
CREATE INDEX monument_martyrs_martyr_idx ON monument_martyrs (martyr_id);
