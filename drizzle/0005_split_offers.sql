CREATE TABLE "split_offers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"deal_id" uuid NOT NULL,
	"side" text NOT NULL,
	"creator_bps" integer NOT NULL,
	"signed" text,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "split_offers_share" CHECK ("split_offers"."creator_bps" between 0 and 10000)
);
--> statement-breakpoint
CREATE INDEX "split_offers_deal_idx" ON "split_offers" USING btree ("deal_id");