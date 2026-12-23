# Testnet milestones (December 2026)

By the end of December, a creator and a brand can run a complete deal on **Stellar testnet** from **passkey smart accounts they control**:

1. The brand funds a Trustless Work escrow in testnet USDC.
2. The creator marks delivery.
3. The money is released when the brand approves. If the brand stays silent past the review window, the creator releases it.
4. A dispute settles by a split both sides sign, or by a fixed default after the deadline.
5. Every outcome is written to a **two-sided deal record** that any app can read.

No server holds keys, AI never touches funds, and nothing goes to mainnet before an independent audit.

Each box below is ticked when its evidence is linked: a pull request, a contract or account link, a transaction hash or a recording.

## 1. Passkey smart accounts

Every creator and brand gets a smart account secured by a passkey on their own device, through the **Smart Account Kit**. People who already use a Stellar wallet can connect it through **Stellar Wallets Kit**. Every deal action (funding, marking delivery, approving, releasing) is signed on the person's device through Soroban authorization. EVRA's backend stores no private keys and never signs for anyone.

**Key management and recovery**
- Each account registers a second passkey on another device as a backup signer. Either passkey can sign, and adding or removing a signer needs an existing one.
- A lost device is replaced by signing in with the backup passkey. EVRA can't recover, freeze or move anyone's funds.
- Test accounts are funded with Friendbot XLM and testnet USDC. There is no gas float or pooled wallet.

**Evidence**
- [x] Smart account addresses for test creators and brands: [the accounts in the testnet run](evidence/testnet-run.md#accounts)
- [x] Transaction hashes signed by passkeys: [every step of that run](evidence/testnet-run.md), and [recovery with the backup passkey](evidence/testnet-run.md#3-both-sides-sign-a-split-and-the-creator-has-lost-their-phone) in the middle of a deal. A script ran it, so its passkeys and its wallet are software ones. They sign the way a phone does.
- [ ] A short screen recording on real devices: sign-up, signing, and recovery with the backup passkey
- [x] Source showing that no private key is stored or used on the server: [a test that fails if one ever is](../tests/unit/signing-guard.test.ts), and [how to check it yourself](TRUST_MODEL.md#check-it-yourself)

## 2. Deal Terms contract on Trustless Work escrow

A new Soroban contract, the **EVRA Deal Terms contract**, is connected to **Trustless Work's escrow** ([what its audit covers](TRUST_MODEL.md#what-you-still-have-to-trust)). The brand funds a single-release escrow in testnet USDC, and the creator is the service provider, release signer and receiver. The Deal Terms contract holds the escrow's **Approver** and **Dispute Resolver** roles and adds the rules the escrow doesn't have:

- **Review window.** The brand can approve at any time with their passkey. If the brand stays silent for the agreed window after delivery, the creator calls the contract to approve, then releases the funds. Soroban contracts are passive, so the trigger is the creator's own transaction; no keeper or EVRA server is involved.
- **Disputes without a trusted resolver.** Either side can raise a dispute before approval. Once work is delivered, the brand can do so only until the review window ends. It settles by a split that both the brand and the creator sign. After the dispute deadline, a default that anyone can trigger applies instead: a full refund if delivery was never marked; otherwise the agreed kill fee goes to the creator and the rest goes back to the brand.

**Trust model:** only the brand and the creator can move money, each by signing on their own device, and the contract's rules decide timeouts and defaults. EVRA holds no admin key over escrowed funds, and Evra, the AI assistant, never signs or approves anything. If EVRA's servers go down, both sides can still call the contracts directly.

**Evidence**
- [x] The Deal Terms contract on testnet: [`CC4L2PIIZMJ7KJZZZYQMGSGZ64JWJITOOR3TIHSSGX36WH7IVI57H3P4`](https://stellar.expert/explorer/testnet/contract/CC4L2PIIZMJ7KJZZZYQMGSGZ64JWJITOOR3TIHSSGX36WH7IVI57H3P4), with [the six Trustless Work escrows it controlled](evidence/testnet-run.md)
- [x] Transaction hashes for each path:

  | Path | Transactions |
  | --- | --- |
  | The brand approves | [`1fe0ed17ae…`](https://stellar.expert/explorer/testnet/tx/1fe0ed17ae49776c3da8914765c14a542e5c1f01486e40dfac0528d0735fccd1), then the release [`8c5e524c82…`](https://stellar.expert/explorer/testnet/tx/8c5e524c824f55e7de822ee518be0ff8f4088205e6932e027d395cae1ddfcff0) |
  | The brand stays silent, so the creator approves | [`d27af87554…`](https://stellar.expert/explorer/testnet/tx/d27af8755418236cdad39feb9d1115bc56590cc098d785d817ac900d53972b0d), then the release [`24963fe0ac…`](https://stellar.expert/explorer/testnet/tx/24963fe0ac280f4ae83013842e12395ec5b8ffc9dccdef50c8c29a00c4376fb4) |
  | A split both sides signed | [`224c51c7a6…`](https://stellar.expert/explorer/testnet/tx/224c51c7a64936e01b50141e7364b348b0c40e808ad7972c64d021e5055f508b) |
  | The default for delivered work: the kill fee | [`b81accd758…`](https://stellar.expert/explorer/testnet/tx/b81accd75898127e66861eb74171f41a00ef10f40646bd3809a890cf9d3ddc9c) |
  | The default for undelivered work: a full refund | [`960f713250…`](https://stellar.expert/explorer/testnet/tx/960f713250f2032197a40ca77d03f2c120081043bff6efc52bac251645a110de) |

- [x] Unit tests for every path, against Trustless Work's real escrow: [the test report](evidence/test-report.md) and [the tests](../contracts/deal-terms/src/test.rs). Testnet runs: [`tests/live`](../tests/live)

## 3. Two-sided deal record

The Deal Terms contract writes every final outcome to a **deal record** as it happens, so no outside reporter or oracle ever writes to it.

- **For creators:** deals completed, total paid, delivery on time, approval on the first try, and disputes.
- **For brands:** deals paid, average days to approve, releases after the review window (ghosting), and disputes opened.

Two of these need the brand and creator to agree on them up front, so the terms carry a delivery date and the number of change requests. The brand asks for changes on chain, which stops the review window until the creator delivers again.

A read function any app can call, and a public record page in the EVRA app that reads straight from the contract.

**Evidence**
- [x] The public record page in the EVRA testnet app: [a creator's record](https://testnet.evra.world/record/CAMXW7CYMJOCHBREB5RANWNOM5PZPVK5JTK6GGI2JJXMMMS2SIG3P3O3) and [a brand's record](https://testnet.evra.world/record/CCQFHMBODNWXOV2U6KGRCP62JQ7AJRNUM2Y444UX3UVWWMFDEFBUCJQH)
- [x] Contract reads showing the entries written after each outcome above: [what the contract wrote down](evidence/testnet-run.md#what-the-contract-wrote-down), with the commands to read it yourself

## The documents

- [x] [Trust model](TRUST_MODEL.md): who can move the money, and what you still have to trust
- [x] [Threat model](THREAT_MODEL.md): what could go wrong, what stops it, and what is still open
- [x] [Keys](KEY_MANAGEMENT.md): who holds which key, and what happens if it is lost
- [x] [Failure and recovery](FAILURE_AND_RECOVERY.md): what to do when a device, a person, a server or the network fails

## Weekly plan

| Week | Work | Done when |
| --- | --- | --- |
| 1–7 Dec | Smart Account Kit and Stellar Wallets Kit in the app: passkey sign-up, a backup passkey, testnet USDC, on-device signing. The Deal Terms contract's interface and its tests, written first. | People create passkey smart accounts on testnet and sign on their own devices; recovery with a backup passkey works; the contract interface and its tests exist. |
| 8–14 Dec | The approval and review-window paths, connected to a single-release Trustless Work escrow: the brand funds, the creator marks delivery, the brand approves or the creator approves after the window. | Both paths work end to end against the escrow on testnet, with unit tests passing. |
| 15–21 Dec | Disputes: raising one, a split both sides sign, and the deterministic default after the deadline. Deal-record writes for every final outcome, for both sides. | Every settlement path is covered by unit tests and testnet runs, and each outcome writes a record entry. |
| 22–30 Dec | The read function and the public record page. Every path run end to end on testnet with passkey accounts, with the transaction hashes collected. The trust model, threat model, key-management model, and failure and recovery plan, written in this repo. | A complete non-custodial deal on testnet with a public two-sided record, every path proven by transaction hashes, and the documentation ready for review. |

## Not in this sprint

- **Mainnet and real money.** Everything runs on Stellar testnet. Mainnet comes only after an independent audit of the Deal Terms contract.
- **A security audit.**
- **AI features.** Evra can never sign, approve, release or move funds, and it isn't used to check delivery or any evidence.
- **Local-currency cash-out.** Payouts stay in testnet USDC; cash-out through standard SEP-24 anchors comes later.
- **Native iOS and Android apps.** The EVRA app is a mobile-ready web app.
