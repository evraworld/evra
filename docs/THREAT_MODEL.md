# Threat model

What could go wrong, what stops it, and what is still open. The [trust model](TRUST_MODEL.md) says who is allowed to do what. This page assumes someone tries anyway.

What we protect, in this order: money in an escrow, the accounts it can pay into, the public record, and people's private data.

## Someone takes over EVRA's servers

This covers a break-in, a bad employee and EVRA itself.

| They try to | What stops them | Still open |
| --- | --- | --- |
| Move, freeze or refund money | The server holds no key, and the contracts have no admin. | None known |
| Serve a tampered page that has you sign something else | The page refuses to ask for more than the step on screen, but that check is in the page too. | **The biggest open risk.** A passkey prompt names the site, not the payment. A Stellar wallet shows what it signs. |
| Give the brand the wrong address for the creator | The funding prompt shows the address. After funding, nobody can change who is paid. | A brand that doesn't compare it with the creator's own Account page |
| Show a deal as funded when it isn't | The deal links to its escrow on a public explorer, and anyone can read the contract. | A creator who starts work without looking |
| Hide a split offer, or go offline | [The recovery page](FAILURE_AND_RECOVERY.md) works without our database. Two people can pass offers to each other as text. | It is served from our domain too |
| Read private deals and messages | Nothing. They are in our database, and they aren't encrypted from us. | Accepted |

## Someone gets into your EVRA account

By reading your email, or by copying a signed-in session.

| They try to | What stops them | Still open |
| --- | --- | --- |
| Take money or sign a step | Every step needs your passkey or your wallet. | None known |
| Redirect a deal that is already funded | The escrow pays only the account it was set up with. | None known |
| Have later deals pay them | If you have a smart account, new deals use it, and once a deal has used it, it can't be swapped. Any change to an account, a signer or a wallet is emailed to you. | Someone who also controls your email can hide that message, and swap an account no deal has used. If you had no account yet, theirs is used until you remove it. |
| Stay in after you notice | "Sign out everywhere else" on the Me page ends their session and turns off Face ID sign-in. An account they set up can still sign in, so the email tells you to remove that too. | They can come back if they still control your email |
| Agree terms in your name | Terms move no money. A brand still has to sign to pay in, and a creator accepts by marking delivery. | Cleaning up after them |

## Someone has your device, or the account that syncs your passkeys

| They try to | What stops them | Still open |
| --- | --- | --- |
| Sign as you | Every signature asks for a face, a fingerprint or the screen lock. | A thief who knows your screen lock, or who gets into the Apple or Google account your passkeys sync to |
| Keep access | Your backup passkey removes the lost device from the account. That can be done in the middle of a deal. | What they do before you remove it |

## The other side of your deal

| They try to | What stops them | Still open |
| --- | --- | --- |
| Go quiet, as a brand | After the review window the creator approves and is paid. A brand that stayed silent can't dispute any more. | None known |
| Dispute to pay less, as a brand | It has to happen inside the review window. The default still pays the kill fee, and the dispute goes on the brand's record. | The gap between the kill fee and the full price |
| Mark delivery without delivering, as a creator | The brand can ask for changes or dispute. | The kill fee, or the full price if the brand never looks |
| Never deliver, as a creator | The brand disputes. After 7 days everything goes back. | Seven days' wait |
| Block a payout by breaking their own account | When the default owes both sides, one that can't be paid gives up its share. | None known |
| Slip in different terms when funding | The app reads the terms from the contract and refuses any that differ from what both sides agreed. | None known |
| Build the default so that only the creator's payment fails | The network refuses a transaction that leaves the creator's account out. | None known |

## A stranger on the network

| They try to | What stops them | Still open |
| --- | --- | --- |
| Pass off a fake escrow | The contract accepts one exact version of the code, with every role, the token and the fee set as a deal needs. | None known |
| Pay into a deal's escrow first, to block it | The brand gets a new escrow on the next try. The stranger has locked up the full amount. | A retry |
| Put a dispute on a creator's record | A deal counts for a creator only if they signed a step of it. | None known |
| Build a good record by dealing with themselves | Nothing. | It costs them 0.3%. A record shows money moving between two addresses, not two people. |
| Use a signature twice | Each works once, for one exact step. A step's signature runs out in about an hour, a split offer's in 3 days. | An offer can't be taken back before then. The person is told so before signing. |
| Flood the app | Sign-in codes are limited to 5 an hour for an address and 20 for a place. An account's record is read from the network at most twice a minute. | A large attack still needs the host's own protection |

## Something we depend on fails or turns bad

| What | What limits it | Still open |
| --- | --- | --- |
| The server that reads the network for us lies | Your device builds each step itself and checks that it signs only that step. The wrong answer can hide or delay something, not redirect money. | One server, run by the Stellar Development Foundation |
| A library we load in the browser is tampered with | Exact versions are locked. Wallet code we don't use is left out. | The same risk as a tampered page |
| Trustless Work's escrow has a bug | We accept only the version we tested, and run every ending against it. | No audit covers that exact version |
| Our contracts have a bug | 42 tests against the real escrow, and every ending run on testnet. | No outside audit, and no way to pause or upgrade |
| Circle freezes an account | Nothing. | Accepted: it is how USDC works |

## The AI assistant is tricked

A brand can write instructions into an offer. The worst they get is a poor draft, or a counter-offer inside the limits the creator set. The assistant's code can't approve terms, sign, or touch the chain, whatever the text says.

## Before real money

1. An outside audit of both contracts, against the escrow version we use.
2. A way to know the page is the one we published, so that a break-in at our host can't change what people sign.
3. A limit on which scripts a page may run. Today the page blocks framing and form tricks, but not an injected script.
4. A way to pay network fees that doesn't rely on testnet's free money.
5. More than one server to read the network from.
