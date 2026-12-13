CREATE TYPE "public"."candle_status" AS ENUM('pending', 'approved', 'rejected');--> statement-breakpoint
CREATE TYPE "public"."consent_scope" AS ENUM('public', 'researchers', 'archive');--> statement-breakpoint
CREATE TYPE "public"."record_status" AS ENUM('draft', 'published');--> statement-breakpoint
CREATE TYPE "public"."testimony_kind" AS ENUM('text', 'photo', 'audio', 'video', 'document');--> statement-breakpoint
CREATE TYPE "public"."testimony_status" AS ENUM('proposed', 'in_review', 'published', 'rejected');--> statement-breakpoint
CREATE TYPE "public"."user_role" AS ENUM('admin', 'editor', 'reviewer');--> statement-breakpoint
CREATE TABLE "audit_log" (
	"id" serial PRIMARY KEY NOT NULL,
	"at" timestamp with time zone DEFAULT now() NOT NULL,
	"actor_id" integer,
	"actor_email" text DEFAULT '' NOT NULL,
	"action" text NOT NULL,
	"entity" text DEFAULT '' NOT NULL,
	"entity_id" text DEFAULT '' NOT NULL,
	"summary" text DEFAULT '' NOT NULL,
	"details" jsonb,
	"ip_hash" text DEFAULT '' NOT NULL,
	"prev_hash" text DEFAULT '' NOT NULL,
	"hash" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "candles" (
	"id" serial PRIMARY KEY NOT NULL,
	"martyr_id" integer,
	"name" text DEFAULT '' NOT NULL,
	"message" text DEFAULT '' NOT NULL,
	"status" "candle_status" DEFAULT 'pending' NOT NULL,
	"ip_hash" text DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "events" (
	"id" serial PRIMARY KEY NOT NULL,
	"date" date NOT NULL,
	"title_ar" text NOT NULL,
	"title_fr" text DEFAULT '' NOT NULL,
	"title_en" text DEFAULT '' NOT NULL,
	"body_ar" text DEFAULT '' NOT NULL,
	"body_fr" text DEFAULT '' NOT NULL,
	"body_en" text DEFAULT '' NOT NULL,
	"region_id" integer,
	"is_demo" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE "login_attempts" (
	"id" serial PRIMARY KEY NOT NULL,
	"email" text NOT NULL,
	"ip_hash" text NOT NULL,
	"success" boolean NOT NULL,
	"at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "martyrs" (
	"id" serial PRIMARY KEY NOT NULL,
	"public_id" text NOT NULL,
	"first_name_ar" text NOT NULL,
	"last_name_ar" text NOT NULL,
	"first_name_fr" text DEFAULT '' NOT NULL,
	"last_name_fr" text DEFAULT '' NOT NULL,
	"birth_date" date,
	"birth_place_ar" text DEFAULT '' NOT NULL,
	"birth_place_fr" text DEFAULT '' NOT NULL,
	"death_date" date,
	"death_place_ar" text DEFAULT '' NOT NULL,
	"death_place_fr" text DEFAULT '' NOT NULL,
	"death_lat" double precision,
	"death_lng" double precision,
	"region_id" integer,
	"bio_ar" text DEFAULT '' NOT NULL,
	"bio_fr" text DEFAULT '' NOT NULL,
	"bio_en" text DEFAULT '' NOT NULL,
	"status" "record_status" DEFAULT 'draft' NOT NULL,
	"is_demo" boolean DEFAULT false NOT NULL,
	"search_key" text DEFAULT '' NOT NULL,
	"search_key_compact" text DEFAULT '' NOT NULL,
	"search_text" text DEFAULT '' NOT NULL,
	"record_hash" text DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "martyrs_public_id_unique" UNIQUE("public_id")
);
--> statement-breakpoint
CREATE TABLE "media" (
	"id" serial PRIMARY KEY NOT NULL,
	"martyr_id" integer NOT NULL,
	"kind" text DEFAULT 'photo' NOT NULL,
	"path" text NOT NULL,
	"caption_ar" text DEFAULT '' NOT NULL,
	"sort" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "monument_martyrs" (
	"monument_id" integer NOT NULL,
	"martyr_id" integer NOT NULL,
	CONSTRAINT "monument_martyrs_monument_id_martyr_id_pk" PRIMARY KEY("monument_id","martyr_id")
);
--> statement-breakpoint
CREATE TABLE "monuments" (
	"id" serial PRIMARY KEY NOT NULL,
	"slug" text NOT NULL,
	"qr_code" text NOT NULL,
	"name_ar" text NOT NULL,
	"name_fr" text DEFAULT '' NOT NULL,
	"name_en" text DEFAULT '' NOT NULL,
	"story_ar" text DEFAULT '' NOT NULL,
	"story_fr" text DEFAULT '' NOT NULL,
	"story_en" text DEFAULT '' NOT NULL,
	"address_ar" text DEFAULT '' NOT NULL,
	"region_id" integer,
	"lat" double precision NOT NULL,
	"lng" double precision NOT NULL,
	"photo" text DEFAULT '' NOT NULL,
	"status" "record_status" DEFAULT 'draft' NOT NULL,
	"is_demo" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "monuments_slug_unique" UNIQUE("slug"),
	CONSTRAINT "monuments_qr_code_unique" UNIQUE("qr_code")
);
--> statement-breakpoint
CREATE TABLE "notifications" (
	"id" serial PRIMARY KEY NOT NULL,
	"role" text DEFAULT '' NOT NULL,
	"recipient" text DEFAULT '' NOT NULL,
	"kind" text NOT NULL,
	"message" text NOT NULL,
	"link" text DEFAULT '' NOT NULL,
	"read_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "rate_hits" (
	"id" serial PRIMARY KEY NOT NULL,
	"bucket" text NOT NULL,
	"at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "regions" (
	"id" serial PRIMARY KEY NOT NULL,
	"code" text NOT NULL,
	"name_ar" text NOT NULL,
	"name_fr" text NOT NULL,
	"name_en" text NOT NULL,
	"lat" double precision NOT NULL,
	"lng" double precision NOT NULL,
	CONSTRAINT "regions_code_unique" UNIQUE("code")
);
--> statement-breakpoint
CREATE TABLE "sessions" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "testimonies" (
	"id" serial PRIMARY KEY NOT NULL,
	"tracking_code" text NOT NULL,
	"martyr_id" integer,
	"martyr_name_hint" text DEFAULT '' NOT NULL,
	"author_name" text NOT NULL,
	"relation" text DEFAULT '' NOT NULL,
	"contact" text DEFAULT '' NOT NULL,
	"kind" "testimony_kind" DEFAULT 'text' NOT NULL,
	"title" text DEFAULT '' NOT NULL,
	"body" text DEFAULT '' NOT NULL,
	"file_path" text DEFAULT '' NOT NULL,
	"file_mime" text DEFAULT '' NOT NULL,
	"consent_scope" "consent_scope" DEFAULT 'public' NOT NULL,
	"consent_at" timestamp with time zone,
	"consent_version" text DEFAULT 'v1' NOT NULL,
	"consent_withdrawn_at" timestamp with time zone,
	"status" "testimony_status" DEFAULT 'proposed' NOT NULL,
	"review_note" text DEFAULT '' NOT NULL,
	"reviewed_by" integer,
	"reviewed_at" timestamp with time zone,
	"is_demo" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "testimonies_tracking_code_unique" UNIQUE("tracking_code")
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" serial PRIMARY KEY NOT NULL,
	"email" text NOT NULL,
	"name" text NOT NULL,
	"password_hash" text NOT NULL,
	"role" "user_role" DEFAULT 'reviewer' NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_login_at" timestamp with time zone,
	CONSTRAINT "users_email_unique" UNIQUE("email")
);
--> statement-breakpoint
ALTER TABLE "candles" ADD CONSTRAINT "candles_martyr_id_martyrs_id_fk" FOREIGN KEY ("martyr_id") REFERENCES "public"."martyrs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "events" ADD CONSTRAINT "events_region_id_regions_id_fk" FOREIGN KEY ("region_id") REFERENCES "public"."regions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "martyrs" ADD CONSTRAINT "martyrs_region_id_regions_id_fk" FOREIGN KEY ("region_id") REFERENCES "public"."regions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "media" ADD CONSTRAINT "media_martyr_id_martyrs_id_fk" FOREIGN KEY ("martyr_id") REFERENCES "public"."martyrs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "monument_martyrs" ADD CONSTRAINT "monument_martyrs_monument_id_monuments_id_fk" FOREIGN KEY ("monument_id") REFERENCES "public"."monuments"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "monument_martyrs" ADD CONSTRAINT "monument_martyrs_martyr_id_martyrs_id_fk" FOREIGN KEY ("martyr_id") REFERENCES "public"."martyrs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "monuments" ADD CONSTRAINT "monuments_region_id_regions_id_fk" FOREIGN KEY ("region_id") REFERENCES "public"."regions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "testimonies" ADD CONSTRAINT "testimonies_martyr_id_martyrs_id_fk" FOREIGN KEY ("martyr_id") REFERENCES "public"."martyrs"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "audit_hash_idx" ON "audit_log" USING btree ("hash");--> statement-breakpoint
CREATE INDEX "candles_martyr_idx" ON "candles" USING btree ("martyr_id");--> statement-breakpoint
CREATE INDEX "candles_created_idx" ON "candles" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "login_attempts_idx" ON "login_attempts" USING btree ("email","at");--> statement-breakpoint
CREATE INDEX "martyrs_region_idx" ON "martyrs" USING btree ("region_id");--> statement-breakpoint
CREATE INDEX "martyrs_death_date_idx" ON "martyrs" USING btree ("death_date");--> statement-breakpoint
CREATE INDEX "martyrs_status_idx" ON "martyrs" USING btree ("status");--> statement-breakpoint
CREATE INDEX "rate_hits_idx" ON "rate_hits" USING btree ("bucket","at");--> statement-breakpoint
CREATE INDEX "testimonies_status_idx" ON "testimonies" USING btree ("status");--> statement-breakpoint
CREATE INDEX "testimonies_martyr_idx" ON "testimonies" USING btree ("martyr_id");