# Contracts

Two Soroban contracts, testnet only. Neither has an admin, an upgrade path or a keeper.

| Contract | What it does |
| --- | --- |
| [`deal-terms`](deal-terms/src/lib.rs) | Holds the Approver and Dispute Resolver roles of a [Trustless Work](https://github.com/Trustless-Work/Trustless-Work-Smart-Escrow) single-release escrow, adds the review window and the dispute rules, and keeps the deal record. |
| [`dispute-gate`](dispute-gate/src/lib.rs) | Holds the escrow's Platform role and raises its dispute flag when `deal-terms` asks. Nothing else. |

The escrow holds the money. `deal-terms` never does.

## One deal

| Step | Who signs | Call |
| --- | --- | --- |
| Set the terms and pay in | Brand | `fund(escrow, brand, creator, terms)` |
| Mark delivery | Creator | `deliver(escrow)` |
| Ask for changes | Brand, inside the review window, as often as the terms allow | `request_changes(escrow)` |
| Approve | Brand, at any time. Creator, once the review window has passed | `approve(escrow, by)` |
| Release | Creator | `release(escrow)` |
| Open a dispute | Brand, before approval and, once work is delivered, only until the review window ends. Creator, any time before approval | `dispute(escrow, by)` |
| Settle by a split | Brand and creator, both | `settle(escrow, creator_bps)` |
| Apply the default | Anyone, after the dispute deadline | `apply_default(escrow)` |

The default is a full refund if delivery was never marked. Otherwise the kill fee goes to the creator and the rest goes back to the brand.

Some accounts can't be paid: a classic Stellar account without a USDC trustline, or one that Circle has frozen. When the default owes both sides, one that can't be paid gives up its own share, so neither side can hold the other's money by making its own payment fail. A split pays both or nothing. Trustless Work's fee account can't block a deal either: if it can't be paid, the fee stays with the people in the deal.

`fund` refuses an escrow unless it runs the expected Trustless Work code and holds the expected USDC, `deal-terms` is its approver and dispute resolver, the gate is its platform, the creator holds every other role, the platform fee is zero and it has exactly one milestone.

Trustless Work's escrow keeps 0.3% of whatever leaves it.

## The deal record

The call that ends a deal also writes it to both sides' records. There is no other way to write to them, so no server, oracle or admin can add, change or remove an entry.

| Read | Returns |
| --- | --- |
| `creator_record(who)` | Deals finished, completed, delivered, on time, approved first try and disputed, and the total paid |
| `brand_record(who)` | Deals finished and completed, reviews and the time they took, releases after silence, and disputes opened |
| `creator_deals(who, from)`, `brand_deals(who, from)` | The escrows behind those numbers, 20 at a time |
| `deal(escrow)` | One deal: its terms, dates, who approved or disputed it, and what the creator got |

The app shows an account's record at `/record/<address>`, and gives it as JSON at `/api/record/<address>`. Both are open to anyone and read from the contract, not from EVRA's database. Amounts in the JSON are US cents and times are ISO 8601.

- **It goes on the creator's record only if the creator signed a step of it.** Anyone can fund an escrow that names a creator who never agreed, so otherwise a stranger could put disputes on their record. It is always on the brand's record, because the brand signs to fund it.
- **On time** compares the first delivery with `deliver_by` in the terms.
- **First try** means the brand approved without calling `request_changes`. A release after silence doesn't count.
- **Average time to approve** is `review_secs / reviewed`. It covers only delivered work the brand approved itself.
- **Paid** is the creator's share before Trustless Work's fee, and never more than the deal amount.

## Why there is a gate

The escrow refuses a dispute raised by its own dispute resolver, and `deal-terms` is that resolver. The brand holds no role on the escrow, so without the gate a brand could not open a dispute. The gate holds the Platform role only to raise that flag. It exposes none of the platform's other powers, so nobody can change an escrow after it is funded.

## Build and test

You need Rust with the `wasm32v1-none` target and the [Stellar CLI](https://developers.stellar.org/docs/tools/cli).

```bash
cd contracts
scripts/fetch-escrow.sh   # builds Trustless Work's escrow at the pinned commit, once
cargo test
stellar contract build
```

The tests run every path against Trustless Work's real escrow, not a mock. The escrow is built from source at the commit pinned in [`scripts/fetch-escrow.sh`](scripts/fetch-escrow.sh). To move to a newer escrow, change that commit and re-run the tests.

## On testnet

Deployed on 23 December 2026 with [`scripts/deploy-testnet.sh`](scripts/deploy-testnet.sh). [Six whole deals](../docs/evidence/testnet-run.md) have run through it, one for each way a deal can end and one with a Stellar wallet. [Check that the code there is this code](../docs/TRUST_MODEL.md#check-it-yourself).

| What | Address or hash |
| --- | --- |
| `deal-terms` | [`CC4L2PIIZMJ7KJZZZYQMGSGZ64JWJITOOR3TIHSSGX36WH7IVI57H3P4`](https://stellar.expert/explorer/testnet/contract/CC4L2PIIZMJ7KJZZZYQMGSGZ64JWJITOOR3TIHSSGX36WH7IVI57H3P4) ([deployment](https://stellar.expert/explorer/testnet/tx/0107ac87d7c38499acc68e0793831b9844f242a4e9fa6e4564c44f86d5b6c453)) |
| `dispute-gate` | [`CCMASCMCRA722LJ3BW7BFBRJ6RZATYD2L3ZTSTNCSK72M3XXBZC3VD2B`](https://stellar.expert/explorer/testnet/contract/CCMASCMCRA722LJ3BW7BFBRJ6RZATYD2L3ZTSTNCSK72M3XXBZC3VD2B) ([deployment](https://stellar.expert/explorer/testnet/tx/89d18bebcb756fb7fdb8d1c559a2827e0074a62f4768332c205d0b67f6b4cd99)) |
| USDC it accepts | [`CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA`](https://stellar.expert/explorer/testnet/contract/CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA), Circle's testnet USDC |
| Escrow code it accepts | `ec4219cb3725f17cfbb5cc0af3adf47db6f71a16448bf287cfe7f5b45219cf7c`, built from the commit pinned in `fetch-escrow.sh` |
| Trustless Work's fee goes to | [`GASTGRVMFUXWUDXSWG6NHCZY4BPT43YAA34RUN2C35ISXM4IV4JSWWVP`](https://stellar.expert/explorer/testnet/account/GASTGRVMFUXWUDXSWG6NHCZY4BPT43YAA34RUN2C35ISXM4IV4JSWWVP) |

The gate and the last three rows are fixed for good. Changing one means deploying again.

Trustless Work doesn't publish a testnet fee address. This is the one their own [test report](https://github.com/Trustless-Work/trustlesswork-smart-contract-stellar/blob/ec4182547a0258d4f81694fa596ab90c11a06bd0/report/evidence-report.md) pays in its [release transaction](https://stellar.expert/explorer/testnet/tx/ef8563c036bd392ea27c285e4368da6edc471a52fd90cff062f933af447bb604), and it holds a trustline for Circle's USDC, which a payout needs.

## A practice copy

Most automated tests use a second deployment with a token they can mint, so they don't depend on how much of Circle's test USDC is for sale that day. To make one:

```bash
stellar keys generate practice --fund --network testnet
ISSUER=$(stellar keys address practice)
stellar contract asset deploy --asset USDC:$ISSUER --source-account practice --network testnet
USDC=USDC:$ISSUER FEE_TO=$ISSUER contracts/scripts/deploy-testnet.sh practice
```

Then run whole deals through it, signed by software passkeys, with the addresses it printed:

```bash
NEXT_PUBLIC_EVRA_DEAL_TERMS=C... NEXT_PUBLIC_EVRA_DISPUTE_GATE=C... NEXT_PUBLIC_EVRA_USDC_ISSUER=$ISSUER \
EVRA_PRACTICE_ISSUER_SECRET=$(stellar keys secret practice) npm run test:live -- tests/live/deal.test.ts
```

The same three `NEXT_PUBLIC_` settings point the app at the practice copy.

## Known limits

- The creator is the escrow's release signer, so after approval they can release on the escrow directly and choose where Trustless Work's 0.3% fee goes. Anyone can then call `release` to record the outcome.
- The USDC contract and the escrow's Wasm hash are fixed when `deal-terms` is deployed. A new escrow version needs a new `deal-terms`.
- A record shows that money moved between two accounts. It can't show that they belong to different people: someone can deal with themselves for the price of the 0.3% fee.
- A deal goes on the record when it ends. One that is approved but never released, or disputed but never settled, isn't there yet.
- An entry nobody writes for 120 days is archived by the network. Anyone can extend or restore it.
- The tests mock signatures. The testnet runs prove the real signing paths.
- Nobody outside EVRA has audited these contracts. What that means is in the [trust model](../docs/TRUST_MODEL.md) and the [threat model](../docs/THREAT_MODEL.md).
