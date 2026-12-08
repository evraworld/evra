CREATE TABLE "deal_escrows" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"deal_id" uuid NOT NULL,
	"contract_id" text NOT NULL,
	"funder" text NOT NULL,
	"receiver" text NOT NULL,
	"state" text NOT NULL,
	"amount_cents" integer NOT NULL,
	"review_window_secs" integer NOT NULL,
	"dispute_window_secs" integer NOT NULL,
	"kill_fee_cents" integer NOT NULL,
	"delivered_at" timestamp with time zone,
	"disputed_at" timestamp with time zone,
	"fund_tx" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "deal_escrows_contract_public" CHECK ("deal_escrows"."contract_id" ~ '^C[A-Z2-7]{55}$'),
	CONSTRAINT "deal_escrows_parties_public" CHECK ("deal_escrows"."funder" ~ '^[GC][A-Z2-7]{55}$' and "deal_escrows"."receiver" ~ '^[GC][A-Z2-7]{55}$'),
	CONSTRAINT "deal_escrows_amount_positive" CHECK ("deal_escrows"."amount_cents" > 0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX "deal_escrows_deal_uq" ON "deal_escrows" USING btree ("deal_id");--> statement-breakpoint
CREATE UNIQUE INDEX "deal_escrows_contract_uq" ON "deal_escrows" USING btree ("contract_id");