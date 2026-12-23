# Trust model

Who can move the money in a deal, who can't, and what you still have to trust. Everything here runs on Stellar testnet, with test money.

## How money leaves an escrow

Each deal has an escrow of its own. The brand pays in once. After that nobody can change the amount, the terms or who gets paid. There are five ways out:

| Ending | Who signs | When |
| --- | --- | --- |
| The creator is paid in full | The brand approves, the creator releases | Any time |
| The creator is paid in full | The creator approves, then releases | The brand hasn't answered by the end of the review window (1 to 14 days, set in the terms) |
| Both sides agree a split | The brand and the creator, for the same split | During a dispute |
| The default for delivered work: the kill fee to the creator, the rest to the brand | Anyone can send it | 7 days into a dispute |
| The default for undelivered work: everything back to the brand | Anyone can send it | 7 days into a dispute |

Trustless Work, whose escrow holds the money, keeps 0.3% of whatever leaves it. [All five have been run on testnet](evidence/testnet-run.md), with a link to every signature.

## Who can do what

| Who | Can | Can't |
| --- | --- | --- |
| **Brand** | Pay in. Ask for as many changes as the terms allow. Approve. Open a dispute until the review window ends. Sign a split. | Take money back alone, change the terms, dispute after staying silent, or stop a payment it has approved |
| **Creator** | Mark delivery. Open a dispute before approval. Approve after silence. Release. Sign a split. | Approve early, or take money before approval |
| **EVRA** | Show the deal, check a step before you sign it, pass a signed offer to the other side, and read results from the contract | Move, freeze, refund or redirect money, sign for anyone, decide a dispute, or change a record |
| **Evra, the AI assistant** | Draft, point out risks, and send counter-offers inside the creator's own limits | Approve terms, sign, release or judge delivery. No code connects it to any of them |
| **Whoever deployed the contracts** | Nothing | There is no admin, upgrade or pause function |
| **Anyone else** | Send a default that is due, record a payment the creator already took, and read everything | Everything else |

## What you still have to trust

1. **The page EVRA serves you.** This is the biggest one. A passkey prompt names the website, not the payment, so a tampered page could show one thing and have you sign another. The app refuses to ask for more than the step on screen, but that check is part of the page too. A Stellar wallet shows you the transaction itself, so it doesn't rely on our page.
2. **Trustless Work's escrow contract.** We accept one exact version and refuse any other. Runtime Verification [audited it in 2025](https://runtimeverification.com/public-report/trustless-work). The version we use has 119 later changes, so the audit doesn't cover it exactly.
3. **OpenZeppelin's smart account and passkey check** (v0.8.0). OpenZeppelin's own auditors [review each release](https://github.com/OpenZeppelin/stellar-contracts/blob/main/audits/README.md), this one included. The [Smart Account Kit](https://github.com/stellar/smart-account-kit), which talks to it from your browser, says itself that it is unaudited.
4. **Our own two contracts.** Nobody outside EVRA has audited them. That has to happen before real money.
5. **Circle**, which issues USDC and can freeze any account that holds it, an escrow included.
6. **Stellar's test network**, which is wiped two to four times a year.
7. **Whoever syncs your passkeys**, such as Apple or Google. See [Keys](KEY_MANAGEMENT.md).

## What the rules don't protect you from

- **A dispute limits what a creator can be sure of.** Until the review window ends, a brand can open one. If nobody agrees, the creator gets the kill fee and no more. New term sheets start at 25%, and both sides can change it. Read that number before you agree.
- **Marking delivery isn't proof of delivery.** Nobody checks the work. A brand that doesn't look in time pays in full. One that disputes in time risks the kill fee.
- **A record isn't an identity.** It shows what happened between two addresses, and one person could hold both.
- **In a brand team, one person signs.** The escrow belongs to the account that paid in. Only that person can approve or dispute, and refunds go to that account.

## Check it yourself

**The code on testnet is this code.** Build it with Rust 1.94.0 and Stellar CLI 26.1.0, and compare the two hashes:

```sh
cd contracts && scripts/fetch-escrow.sh && stellar contract build
stellar contract fetch --network testnet --id CC4L2PIIZMJ7KJZZZYQMGSGZ64JWJITOOR3TIHSSGX36WH7IVI57H3P4 --out-file live.wasm
sha256sum live.wasm target/wasm32v1-none/release/deal_terms.wasm
```

**Nobody can upgrade it.** This lists every function it has:

```sh
stellar contract info interface --network testnet --id CC4L2PIIZMJ7KJZZZYQMGSGZ64JWJITOOR3TIHSSGX36WH7IVI57H3P4
```

**No key is on the server.** [A test](../tests/unit/signing-guard.test.ts) fails if any server file loads the code that signs, or makes or reads a secret key. [The database](../lib/db/schema.ts) refuses anything shaped like one.

**Read a record without EVRA.** The commands are at the end of [the testnet run](evidence/testnet-run.md).
