ALTER TABLE "otp_codes" ADD COLUMN "asked_from" text;--> statement-breakpoint
ALTER TABLE "outbox" ADD COLUMN "sent_at" timestamp with time zone;--> statement-breakpoint
CREATE INDEX "otp_asked_from_idx" ON "otp_codes" USING btree ("asked_from");