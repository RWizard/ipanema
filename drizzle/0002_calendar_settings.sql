ALTER TABLE "calendars" ADD COLUMN "slug" text;--> statement-breakpoint
ALTER TABLE "calendars" ADD COLUMN "time_zone" text;--> statement-breakpoint
ALTER TABLE "calendars" ADD COLUMN "schedule" jsonb;--> statement-breakpoint
ALTER TABLE "calendars" ADD CONSTRAINT "calendars_slug_unique" UNIQUE("slug");