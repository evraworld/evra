CREATE TABLE "chain_accounts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"address" text NOT NULL,
	"kind" text NOT NULL,
	"network" text DEFAULT 'testnet' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "chain_accounts_address_public" CHECK ("chain_accounts"."address" ~ '^[GC][A-Z2-7]{55}$')
);
--> statement-breakpoint
CREATE TABLE "chain_signers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"account_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"label" text NOT NULL,
	"ref" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "chain_signers_ref_not_seed" CHECK ("chain_signers"."ref" !~ '^S[A-Z2-7]{55}$'),
	CONSTRAINT "chain_signers_wallet_ref_public" CHECK ("chain_signers"."kind" <> 'wallet' or "chain_signers"."ref" ~ '^G[A-Z2-7]{55}$')
);
--> statement-breakpoint
CREATE UNIQUE INDEX "chain_accounts_address_uq" ON "chain_accounts" USING btree ("address");--> statement-breakpoint
CREATE UNIQUE INDEX "chain_accounts_user_kind_uq" ON "chain_accounts" USING btree ("user_id","kind");--> statement-breakpoint
CREATE UNIQUE INDEX "chain_signers_account_ref_uq" ON "chain_signers" USING btree ("account_id","ref");