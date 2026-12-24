CREATE TABLE "webhook_deliveries" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"calendar_id" uuid NOT NULL,
	"booking_id" uuid,
	"event" text NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"next_attempt_at" timestamp with time zone DEFAULT now(),
	"attempted_at" timestamp with time zone,
	"delivered" boolean,
	"result" text
);
--> statement-breakpoint
ALTER TABLE "calendars" ADD COLUMN "webhook" jsonb;--> statement-breakpoint
ALTER TABLE "webhook_deliveries" ADD CONSTRAINT "webhook_deliveries_calendar_id_calendars_id_fk" FOREIGN KEY ("calendar_id") REFERENCES "public"."calendars"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "webhook_deliveries" ADD CONSTRAINT "webhook_deliveries_booking_id_bookings_id_fk" FOREIGN KEY ("booking_id") REFERENCES "public"."bookings"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE FUNCTION queue_webhook() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO webhook_deliveries (calendar_id, booking_id, event)
  SELECT NEW.calendar_id, NEW.id, CASE WHEN TG_OP = 'INSERT' THEN 'booking.created' ELSE 'booking.cancelled' END
  FROM calendars WHERE id = NEW.calendar_id AND webhook IS NOT NULL;
  RETURN NULL;
END $$;--> statement-breakpoint
CREATE TRIGGER bookings_webhook_created AFTER INSERT ON bookings FOR EACH ROW EXECUTE FUNCTION queue_webhook();--> statement-breakpoint
CREATE TRIGGER bookings_webhook_cancelled AFTER UPDATE OF cancelled_at ON bookings FOR EACH ROW
  WHEN (OLD.cancelled_at IS NULL AND NEW.cancelled_at IS NOT NULL) EXECUTE FUNCTION queue_webhook();
