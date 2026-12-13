CREATE EXTENSION IF NOT EXISTS pg_trgm;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS martyrs_search_key_trgm ON martyrs USING gin (search_key gin_trgm_ops);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS martyrs_search_compact_trgm ON martyrs USING gin (search_key_compact gin_trgm_ops);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS martyrs_search_text_trgm ON martyrs USING gin (search_text gin_trgm_ops);
