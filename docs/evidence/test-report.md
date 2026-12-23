# Test report

[GitHub ran these tests](https://github.com/evraworld/evra/actions/runs/51341049181) on 23 December 2026, on commit [`a60eac3`](https://github.com/evraworld/evra/commit/a60eac31607d2c53042b3afa8292234001a63cf4). All of them passed.

| What was tested | Passed | Failed |
| --- | --- | --- |
| The contracts, against Trustless Work's real escrow | 42 | 0 |
| The app: terms, payments, sign-in, messages and records | 295 | 0 |
| The app in a real browser, including three whole deals | 10 | 0 |

**What these tests can't show.** The contract tests check whose signature each step needs, but don't make real ones. The browser deals run on a simulated chain. For real signatures on a real network, see [the testnet run](testnet-run.md): a script took deals to every possible ending on Stellar testnet. A run on real phones is still to come.

## What the contract tests prove

Each line is the name of a test in [`contracts/deal-terms/src/test.rs`](../../contracts/deal-terms/src/test.rs), with spaces for underscores.

### The brand approves

- The brand approves and the creator is paid
- The brand may approve before delivery is marked
- Nothing is released before approval
- Approved work is paid even if the creator flagged the escrow

### The brand goes silent, or asks for changes

- A silent brand cannot hold the payment past the review window
- The creator cannot approve work they never delivered
- Asking for changes stops the review window until the next delivery
- A brand cannot use change requests to stall or to avoid the kill fee

### Opening a dispute

- The brand can dispute until the last second of the window and any time before delivery
- The brand cannot dispute once the review window has passed
- Approved work cannot be disputed
- Disputed work cannot be approved
- A dispute the creator raised on the escrow itself still settles

### Both sides sign a split

- A dispute settles by a split both sides sign
- A split is a share of the whole
- A split needs an open dispute

### Nobody agrees, so the default applies

- After the deadline anyone applies the default and delivered work earns the kill fee
- The default refunds the brand when delivery was never marked
- The default needs an open dispute

### An account can't receive money

- An account that cannot be paid loses its own share and cannot hold the other sides
- A brand that cannot be refunded waits and undelivered work is never paid
- A split moves nothing when one side cannot be paid
- A fee account that cannot be paid does not lock the money

### The deal record

- An approved deal goes on both records when it is paid
- A silent brand is on record and its silence is not a first try approval
- A split is on record with what the creator got and who opened the dispute
- Both defaults are on record
- Late work is on record as late
- A finished deal is recorded once
- Records add up across deals and list them in order
- Topping up an escrow does not raise the record
- Nobody can write on the record of a creator who signed nothing
- A release made on the escrow itself can be recorded by anyone

### Funding, and who may sign

- Funding moves the amount into the escrow
- An escrow is funded once
- Terms must make sense
- An escrow we do not control is refused
- A look alike escrow is refused
- The brand and the creator are different people
- A stranger cannot approve or dispute
- Only the creator signs delivery and release
- Only deal terms can raise the gate

## Run them yourself

```bash
(cd contracts && scripts/fetch-escrow.sh && cargo test)   # the contracts; contracts/README.md says what to install
npm ci && npm test                                        # the app
```

The browser tests have [their own instructions](../../e2e/README.md). GitHub runs all three on every change: [every run](https://github.com/evraworld/evra/actions/workflows/ci.yml).
