CREATE TABLE "callback_requests" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"received_at" timestamp with time zone DEFAULT now() NOT NULL,
	"content_type" text,
	"authorized" boolean NOT NULL,
	"body" text NOT NULL
);
