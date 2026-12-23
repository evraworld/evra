# When something goes wrong

What to do when a device, a person, a server or a network lets you down. The first half is for people in a deal, the second for whoever runs EVRA.

## For people in a deal

### EVRA is down, or you don't trust its pages

Open **`/recover`** on EVRA's address. It asks EVRA's server and database for nothing: your device talks to the contract directly, and you can take any step from there.

Two things to keep, because you can't look them up when EVRA is down:

- **The escrow's address.** It is in the email you get when the deal is funded.
- **Your recovery details**, if you use a passkey account and may need to act from a new device. Copy them on the Account page. They are public and can't sign anything.

**With a Stellar wallet you don't need our website at all.** These commands finish a deal with the [Stellar CLI](https://developers.stellar.org/docs/tools/cli). `me` is your wallet's key. `stellar keys add me --secure-store` asks for your recovery phrase once and keeps the key in your computer's own secure store.

```sh
DEAL_TERMS=CC4L2PIIZMJ7KJZZZYQMGSGZ64JWJITOOR3TIHSSGX36WH7IVI57H3P4
ESCROW=C...   # from your email
ME=$(stellar keys address me)

# How the deal stands
stellar contract invoke --network testnet --source-account me --id $DEAL_TERMS --send no -- deal --escrow $ESCROW

# Creator: mark delivery, then take the payment once it is approved
stellar contract invoke --network testnet --source-account me --id $DEAL_TERMS -- deliver --escrow $ESCROW
stellar contract invoke --network testnet --source-account me --id $DEAL_TERMS -- release --escrow $ESCROW

# Brand at any time, or creator after the review window: approve
stellar contract invoke --network testnet --source-account me --id $DEAL_TERMS -- approve --escrow $ESCROW --by $ME

# Either side: open a dispute. After 7 days, anyone: apply the default
stellar contract invoke --network testnet --source-account me --id $DEAL_TERMS -- dispute --escrow $ESCROW --by $ME
stellar contract invoke --network testnet --source-account me --id $DEAL_TERMS -- apply_default --escrow $ESCROW
```

**The clocks don't stop when EVRA does.** A brand that wants to dispute still has to do it before the review window ends.

**If EVRA's address were gone for good,** passkey accounts couldn't sign any more, because a passkey only works on the address it was made on. Wallets still could.

### A step failed, or you can't tell whether it worked

Reload the deal. After a failed step EVRA reads the contract again, so the page shows what really happened.

Trying again is safe. Every step starts by reading the contract, an escrow takes one payment, and no step can happen twice.

### The other side has gone quiet

- **The brand doesn't answer.** When the review window ends, the creator approves and takes the payment.
- **The creator doesn't deliver.** The brand opens a dispute. 7 days later anyone can send everything back.
- **Nobody signs a split.** 7 days after the dispute was opened, anyone can apply the default.

### You lost a device

Sign in on your other one and remove the lost one. [The steps](KEY_MANAGEMENT.md#if-you-lose-a-device).

### Nobody can sign for an account any more

You lost every device, or the wallet's key. EVRA can't let you back in, and neither can anyone else. What still works depends on whose account it was.

**The creator's account:**

- **Before the review window ends, tell the brand to open a dispute.** After 7 days the default sends the money back to the brand, or the kill fee to the lost account and the rest to the brand if delivery was marked. The brand can then pay the creator another way.
- **After approval, or once the review window has ended, the money is stuck.** Only the creator can release it, and it is too late to dispute.

**The brand's account:**

- The creator can still deliver, wait for the review window to end, and be paid.
- A refund goes to the lost account.

**For later deals:**

- **If no deal has paid through the account yet,** remove it on the Account page, with a code we email you, and set up a new one.
- **Otherwise, sign up again with another email address.** We don't swap an account that deals have used. Anyone who got into your email could use that to have your next payment sent to them.

### Stellar wiped the test network

This happens [two to four times a year](https://developers.stellar.org/docs/networks), announced at least two weeks ahead. Accounts, escrows and records are gone, and with them only test money. Create a new smart account. Deals that were still open go back to "agreed" and can be funded again. Finished deals keep their history in EVRA.

## For whoever runs EVRA

Whatever fails here, nobody's money moves, because no key is on the server.

| What fails | What people notice | What to do |
| --- | --- | --- |
| **The app or its host** | Only `/recover` may still open. The contract's clocks keep running. | Bring it back. Within half an hour the scheduled job reads every open escrow and catches up. |
| **The database** | Little besides `/recover` works. | Restore it to the latest moment you can. See below. |
| **Email** | No sign-in codes. Other emails are late. | Passkey sign-in still works. Failed emails are sent again for a day, except codes, which people ask for again. |
| **The scheduled job** | Reminders are late. A deal finished outside EVRA looks open until someone acts on it. | Restart the schedule. Nothing on chain depends on it. |
| **The server that reads Stellar for us** | Steps fail with "Stellar testnet didn't answer". Nothing changes. | Wait. Its address is set in [`lib/chain/testnet.ts`](../lib/chain/testnet.ts), so moving to another means a deploy. |
| **The AI assistant** | It says it isn't available. | Nothing else depends on it. |
| **A secret leaks** | Nothing yet | Replace it. [What each one can do](KEY_MANAGEMENT.md#secrets-on-the-server). |
| **A bug in the contracts** | Depends on the bug | There is no pause button. See below. |

### Restoring the database

Use point-in-time restore. The scheduled job then brings every deal the database knows in line with the chain.

**What an older copy misses:** a deal funded after that copy was made looks unfunded, and the app would ask the brand to pay again. Warn those brands first. They and their creators can finish the first escrow at `/recover`, with the address from their email.

### A bug in the contracts

The contracts can't be paused or changed, by us or by anyone. So:

1. Stop new deals from being funded: take the app offline. `/recover` has to stay up, for deals that are open.
2. Tell people with open deals what to do, and by when.
3. Fix it, test it, and [deploy again](../contracts/README.md#on-testnet).
4. Once no open deal uses the old contract, set the two new addresses (`NEXT_PUBLIC_EVRA_DEAL_TERMS` and `NEXT_PUBLIC_EVRA_DISPUTE_GATE`) and rebuild. The app and `/recover` talk to one contract at a time.

Records start empty in a new contract. The old ones stay readable at the old address.

### After Stellar wipes the test network

1. Wait for what we build on. Circle's test USDC, Trustless Work's fee address and the [Smart Account Kit's contracts](https://github.com/stellar/smart-account-kit) have to exist again. If one has a new address, change it in `lib/chain/testnet.ts`.
2. Deploy both contracts with [`contracts/scripts/deploy-testnet.sh`](../contracts/scripts/deploy-testnet.sh).
3. Put the new addresses in `lib/chain/testnet.ts`, or in the two settings above.
4. Make the database forget what no longer exists, in one step:

   ```sh
   psql "$DATABASE_URL" -1 -f scripts/after-testnet-reset.sql
   ```

5. Rebuild, and go through [the checks for a new deployment](HOSTING.md#check-it).

## What we have tried

| Failure | How we tried it | Result |
| --- | --- | --- |
| Lost phone in the middle of a deal | The backup passkey removed it on testnet, then finished the deal | [Worked](evidence/testnet-run.md#3-both-sides-sign-a-split-and-the-creator-has-lost-their-phone) |
| Lost phone, on a laptop the phone had approved | Two browsers with test passkeys, on testnet | The laptop removed the phone on its own |
| Stellar stops answering right after a step | Cut the browser off from testnet at that moment, on `/recover` | The page said the step went through, and linked it |
| EVRA's server and database both off | Opened `/recover` and acted on a testnet deal | Worked |
| No EVRA website at all | A wallet user delivered, approved and released with the Stellar CLI alone | [Worked](https://stellar.expert/explorer/testnet/contract/CDKHLMXTX6UBKJTH5Y6XXFHFUDORYCVZY2CKH6JP6VVQFODVS7WHKAZG) |
| A deal finished without EVRA | Ran the scheduled job afterwards | The app caught up |
| The connection drops while sending a step | [Automated test](../tests/unit/deal-escrow.test.ts) | Recorded once, never paid twice |
| The brand never answers | Testnet, with a 40-second review window | [The creator was paid](evidence/testnet-run.md#2-the-brand-never-answers) |
| The test network is wiped | [Automated test](../tests/unit/deal-escrow.test.ts) of the database script | Open deals could be funded again |
| Restoring the database from a backup | Not tried yet. It needs the real host. | |
