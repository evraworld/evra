-- Run once after Stellar resets its test network and the contracts are deployed again:
--   psql "$DATABASE_URL" -1 -f scripts/after-testnet-reset.sql
-- The accounts and escrows are gone from the network, so the app has to forget them too. A deal that was still
-- open goes back to "agreed" and can be funded again. Deals that had ended keep their history.
-- The -1 makes it one change: all of it happens, or none of it.

update deals set status = 'agreed', funded_at = null
where id in (select deal_id from deal_escrows where state not in ('unfunded', 'released', 'settled', 'refunded'));

delete from split_offers;
delete from deal_escrows where state not in ('released', 'settled', 'refunded');
delete from chain_signers;
delete from chain_accounts;
