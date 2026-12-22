ALTER TABLE "deal_escrows" ALTER COLUMN "fund_tx" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "deal_escrows" ADD COLUMN "deliver_by" timestamp with time zone;--> statement-breakpoint
UPDATE "deal_escrows" SET "deliver_by" = "created_at" + interval '21 days';--> statement-breakpoint
ALTER TABLE "deal_escrows" ALTER COLUMN "deliver_by" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "deal_escrows" ADD COLUMN "changes_allowed" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "deal_escrows" ADD COLUMN "changes_asked" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "deal_escrows" ADD COLUMN "paid_cents" integer DEFAULT 0 NOT NULL;