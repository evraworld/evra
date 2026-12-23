import { mkdirSync, writeFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { MemoryStorage, createDefaultContext, createWebAuthnSigner, type TransactionResult } from "smart-account-kit";
import type { EscrowOnChain } from "@/lib/chain";
import type { BrandRecord, CreatorRecord, DealRecord } from "@/lib/chain/record";
import { explorerUrl, shortAddress } from "@/lib/chain/address";
import { birthOf, deviceCredential, fromHex, p256FromSpki } from "@/lib/chain/device";
import { acceptSplit, applyDefault, createEscrow, fundEscrow, offerSplit, takeStep, type FundingPlan } from "@/lib/chain/device-deal";
import { stellarChain } from "@/lib/chain/stellar";
import { fundSmartAccount, fundWallet } from "@/lib/chain/test-funds";
import { TESTNET } from "@/lib/chain/testnet";
import { passkeySigner, walletSigner, type Signer } from "@/lib/chain/wallet";
import { formatMoney } from "@/lib/money";
import { ORIGIN, friendbot, softWallet, testKit } from "./kit";
import { softPasskey } from "./soft-passkey";

// Every way a deal can end, on the deployed contracts, written up in docs/evidence/testnet-run.md with a link for
// every step. The accounts and the Stellar wallet are made for the run, and the test USDC is Circle's, so it needs
// no keys. It takes a few minutes and rewrites that page, so it runs only when asked:
// EVRA_EVIDENCE=1 npm run test:live -- tests/live/every-ending.test.ts

const SHORT = 40; // seconds, for the windows this run has to wait out
const DAY = 86_400;

type Who = { name: string; signer: Signer };
type Phone = Awaited<ReturnType<typeof passkeyAccount>>;
type Run = { title: string; about: string; escrow: string; steps: { what: string; by: string; hash: string }[]; end?: string };

const chain = stellarChain();
const setup: Run["steps"] = [];
const runs: Run[] = [];
const wait = (secs: number) => new Promise((r) => setTimeout(r, secs * 1000));
const done = (r: TransactionResult | undefined) => {
  if (!r?.success) throw new Error(`Not done: ${r?.error.message}`);
  return r.hash;
};
let brandA: Phone, creatorA: Phone, brandB: Phone, creatorB: Phone, brandC: Phone, walletC: Who;

/** An account with one passkey, on a "phone" that lives in this process. */
async function passkeyAccount(name: string) {
  const payer = await friendbot();
  const kit = await testKit(softPasskey(ORIGIN), new MemoryStorage(), payer);
  const { contractId, credentialId, submitResult } = await kit.createWallet("EVRA", name, { autoSubmit: true });
  setup.push({ what: `Creates ${name}'s account, with the passkey as its only signer`, by: "A one-time address", hash: done(submitResult) });
  return { name, kit, payer, address: contractId, signer: passkeySigner(kit, { passkeys: [{ id: credentialId, key: "", rule: 0 }] }, payer) };
}

/** A deal between two people: its escrow is made and funded, and every later step is noted with its transaction. */
async function deal(n: number, title: string, about: string, brand: Who, creator: Who, o: { cents: number; killFeeCents?: number; changes?: number; reviewSecs?: number; disputeSecs?: number }) {
  const plan: FundingPlan = {
    dealId: crypto.randomUUID(),
    brand: brand.signer.address,
    creator: creator.signer.address,
    amountCents: o.cents,
    terms: { reviewSecs: o.reviewSecs ?? 5 * DAY, disputeSecs: o.disputeSecs ?? 7 * DAY, killFeeCents: o.killFeeCents ?? 0, deliverBy: new Date(Date.now() + 14 * DAY * 1000), changes: o.changes ?? 0 },
  };
  const run: Run = { title, about, escrow: await createEscrow(await friendbot(), plan), steps: [] };
  runs[n - 1] = run;
  const step = async (what: string, by: string, sent: Promise<string>) => {
    const hash = await sent;
    expect(await chain.isStepOf(hash, run.escrow)).toBe(true);
    run.steps.push({ what, by, hash });
    console.log(title, "|", what, "|", hash);
  };
  await step(`Puts ${formatMoney(o.cents)} in the escrow`, brand.name, fundEscrow(brand.signer, run.escrow, plan));
  const ends = async (state: EscrowOnChain["state"], creatorCents: number) => {
    expect(await chain.escrow(run.escrow)).toMatchObject({ state, paidCents: creatorCents, heldCents: 0 });
    const back = o.cents - creatorCents;
    run.end = [creatorCents && `${formatMoney(creatorCents)} to the creator`, back && `${formatMoney(back)} back to the brand`].filter(Boolean).join(", ");
  };
  return { id: run.escrow, step, ends };
}

async function approvals() {
  const paid = await deal(1, "The brand approves", "The brand asks for one change first, which the terms allow. The creator is paid in full.", brandA, creatorA, { cents: 40_000, changes: 1 });
  await paid.step("Marks the work delivered", creatorA.name, takeStep(creatorA.signer, paid.id, "deliver"));
  await paid.step("Asks for a change", brandA.name, takeStep(brandA.signer, paid.id, "request_changes"));
  await paid.step("Marks the work delivered again", creatorA.name, takeStep(creatorA.signer, paid.id, "deliver"));
  await paid.step("Approves the work", brandA.name, takeStep(brandA.signer, paid.id, "approve"));
  await paid.step("Releases the payment", creatorA.name, takeStep(creatorA.signer, paid.id, "release"));
  await paid.ends("released", 40_000);

  const silent = await deal(2, "The brand never answers", `The review window is ${SHORT} seconds here. Once it is over, the creator approves and is paid in full. Nobody else has to act.`, brandA, creatorA, { cents: 25_000, reviewSecs: SHORT });
  await silent.step("Marks the work delivered", creatorA.name, takeStep(creatorA.signer, silent.id, "deliver"));
  await wait(SHORT + 5);
  await silent.step("Approves, because the review window is over", creatorA.name, takeStep(creatorA.signer, silent.id, "approve"));
  await silent.step("Releases the payment", creatorA.name, takeStep(creatorA.signer, silent.id, "release"));
  await silent.ends("released", 25_000);
}

async function disputes() {
  const split = await deal(3, "Both sides sign a split, and the creator has lost their phone", "The creator's first device is removed in the middle of the deal. The backup passkey carries on with the same account and the same escrow.", brandB, creatorB, { cents: 30_000 });
  await split.step("Marks the work delivered", `${creatorB.name}, on the phone`, takeStep(creatorB.signer, split.id, "deliver"));

  // The phone gives a second passkey, on another device, a rule of its own. Then the phone is gone.
  const laptop = softPasskey(ORIGIN);
  const made = await laptop.startRegistration({ optionsJSON: { challenge: "c2VydmVy", rp: { id: "localhost", name: "EVRA" }, user: { id: "dQ", name: "u", displayName: "u" }, pubKeyCredParams: [{ alg: -7, type: "public-key" }] } });
  const backup = { id: made.id, key: await p256FromSpki(made.response.publicKey!), rule: 1 };
  const phone = creatorB.kit;
  setup.push({ what: `Adds a backup passkey to ${creatorB.name}'s account`, by: `${creatorB.name}, on the phone`, hash: done(await phone.signAndSubmitAdmin(await phone.rules.add(createDefaultContext(), "Laptop", [createWebAuthnSigner(TESTNET.webauthnVerifier, fromHex(backup.key), backup.id)], new Map()))) });
  const storage = new MemoryStorage();
  const birth = birthOf((await phone.credentials.getForWallet()).find((c) => c.isPrimary)!);
  await storage.save(deviceCredential({ address: creatorB.address, birth }, backup));
  const kit = await testKit(laptop, storage, creatorB.payer);
  await kit.connectWallet({ contractId: creatorB.address, credentialId: backup.id });
  setup.push({ what: `Removes the lost phone's passkey from ${creatorB.name}'s account`, by: `${creatorB.name}, with the backup passkey`, hash: done(await kit.signAndSubmitAdmin(await kit.rules.remove(0))) });
  const onLaptop: Who = { name: `${creatorB.name}, with the backup passkey`, signer: passkeySigner(kit, { passkeys: [backup] }, creatorB.payer) };

  await split.step("Opens a dispute", brandB.name, takeStep(brandB.signer, split.id, "dispute"));
  const offer = await offerSplit(onLaptop.signer, split.id, 6_000);
  await split.step("Accepts the 60% split the creator signed. One transaction carries both signatures", `${brandB.name} and ${onLaptop.name}`, acceptSplit(brandB.signer, split.id, 6_000, offer));
  await split.ends("settled", 18_000);

  const fee = await deal(4, "Nobody agrees, and the work was delivered", `The time to agree is ${SHORT} seconds here. Then the kill fee from the terms goes to the creator and the rest goes back.`, brandB, onLaptop, { cents: 30_000, killFeeCents: 9_000, disputeSecs: SHORT });
  await fee.step("Marks the work delivered", onLaptop.name, takeStep(onLaptop.signer, fee.id, "deliver"));
  await fee.step("Opens a dispute", brandB.name, takeStep(brandB.signer, fee.id, "dispute"));
  await wait(SHORT + 5);
  await fee.step("Applies the default", "A stranger's address, because anyone may", applyDefault(await friendbot(), fee.id));
  await fee.ends("settled", 9_000);
}

async function withWallet() {
  const paid = await deal(6, "The creator uses a Stellar wallet", "The same deal, with an ordinary Stellar account on one side.", brandC, walletC, { cents: 20_000 });
  await paid.step("Marks the work delivered", walletC.name, takeStep(walletC.signer, paid.id, "deliver"));
  await paid.step("Approves the work", brandC.name, takeStep(brandC.signer, paid.id, "approve"));
  await paid.step("Releases the payment", walletC.name, takeStep(walletC.signer, paid.id, "release"));
  await paid.ends("released", 20_000);

  const back = await deal(5, "Nobody agrees, and nothing was delivered", `The time to agree is ${SHORT} seconds here. Then everything goes back to the brand.`, brandC, walletC, { cents: 20_000, killFeeCents: 6_000, disputeSecs: SHORT });
  await back.step("Opens a dispute", walletC.name, takeStep(walletC.signer, back.id, "dispute"));
  await wait(SHORT + 5);
  await back.step("Applies the default", "A stranger's address, because anyone may", applyDefault(await friendbot(), back.id));
  await back.ends("refunded", 0);
}

function write(asCreator: { name: string; r: CreatorRecord }[], asBrand: { name: string; r: BrandRecord }[]) {
  const tx = (hash: string) => `[\`${hash.slice(0, 10)}…\`](${explorerUrl.tx(hash)})`;
  const at = (address: string) => `[\`${shortAddress(address)}\`](${explorerUrl.address(address)})`;
  const table = (head: string[], rows: string[][]) => [`| ${head.join(" | ")} |`, `| ${head.map(() => "---").join(" | ")} |`, ...rows.map((r) => `| ${r.join(" | ")} |`)].join("\n");
  const steps = (all: Run["steps"]) => table(["Step", "Signed by", "Transaction"], all.map((s) => [s.what, s.by, tx(s.hash)]));
  const average = (secs: number, n: number) => (n ? `${Math.round(secs / n)} seconds` : "none yet");

  const page = `# Every way a deal can end, on Stellar testnet

Run on ${new Date().toISOString().slice(0, 10)}. \`EVRA_EVIDENCE=1 npm run test:live -- tests/live/every-ending.test.ts\` repeats it with new accounts and rewrites this page.

**Real:** the contracts, Circle's test USDC, the escrows, and the signatures, which the network checked.
**Not real:** the people. The test makes the passkeys in software, with the same kind of key and signature a phone makes. It also shortens the windows it has to wait for to ${SHORT} seconds. In the app they are days.

- Deal Terms contract: ${at(TESTNET.dealTerms)}
- Dispute gate: ${at(TESTNET.disputeGate)}

## Accounts

${table(["Who", "Account", "Signs with"], [
  ...[brandA, creatorA, brandB, creatorB, brandC].map((p) => [p.name, at(p.address), p === creatorB ? "Passkey, then the backup passkey" : "Passkey"]),
  [walletC.name, at(walletC.signer.address), "Stellar wallet"],
])}

${steps(setup)}
${runs.map((r, i) => `
## ${i + 1}. ${r.title}

${r.about}

${steps(r.steps)}

**Ended:** ${r.end}. Escrow: ${at(r.escrow)}
`).join("")}
## What the contract wrote down

Read from the contract after the run. Trustless Work keeps 0.3% of every payout, so a creator receives slightly less than the amount recorded.

${table(["Creator", "Deals", "Paid in full", "Total paid", "On time", "Approved first time", "Disputes"], asCreator.map(({ name, r }) => [name, `${r.deals}`, `${r.completed}`, formatMoney(r.paidCents), `${r.onTime} of ${r.delivered}`, `${r.firstTry}`, `${r.disputed}`]))}

${table(["Brand", "Deals", "Paid in full", "Average time to approve", "Never answered", "Disputes opened"], asBrand.map(({ name, r }) => [name, `${r.deals}`, `${r.completed}`, average(r.reviewSecs, r.reviewed), `${r.silent}`, `${r.disputesOpened}`]))}

Anyone can read the same numbers with the Stellar CLI. This changes nothing and costs nothing:

\`\`\`sh
stellar contract invoke --network testnet --source-account ${walletC.signer.address} --send no \\
  --id ${TESTNET.dealTerms} -- creator_record --who ${creatorA.address}
stellar contract invoke --network testnet --source-account ${walletC.signer.address} --send no \\
  --id ${TESTNET.dealTerms} -- brand_record --who ${brandA.address}
\`\`\`
`;
  mkdirSync("docs/evidence", { recursive: true });
  writeFileSync("docs/evidence/testnet-run.md", page);
}

describe.skipIf(!process.env.EVRA_EVIDENCE)("every way a deal can end, on testnet", () => {
  it("ends as the terms say, and the contract writes it down", async () => {
    [brandA, creatorA, brandB, creatorB, brandC] = await Promise.all(["Brand A", "Creator A", "Brand B", "Creator B", "Brand C"].map(passkeyAccount));
    const walletKey = await friendbot();
    walletC = { name: "Creator C", signer: walletSigner(walletKey.publicKey(), softWallet(walletKey)) };
    const funded = await Promise.all([...[brandA, brandB, brandC].map((b) => fundSmartAccount(b.address, 80_000)), fundWallet(walletC.signer, 100)]);
    [brandA, brandB, brandC, walletC].forEach(({ name }, i) => setup.push({ what: `Buys test USDC for ${name}`, by: name === walletC.name ? name : "A one-time address", hash: funded[i] }));
    // Each pair has accounts of its own, so the three can run at the same time.
    await Promise.all([approvals(), disputes(), withWallet()]);

    const records = <T,>(who: Who[], side: (r: DealRecord) => T) => Promise.all(who.map(async ({ name, signer }) => ({ name, r: side(await chain.record(signer.address)) })));
    const asCreator = await records([creatorA, creatorB, walletC], (r) => r.creator);
    const asBrand = await records([brandA, brandB, brandC], (r) => r.brand);
    expect(asCreator.map(({ r }) => [r.deals, r.completed, r.paidCents, r.disputed])).toEqual([[2, 2, 65_000, 0], [2, 0, 27_000, 2], [2, 1, 20_000, 1]]);
    expect(asBrand.map(({ r }) => [r.deals, r.completed, r.silent, r.disputesOpened])).toEqual([[2, 2, 1, 0], [2, 0, 0, 2], [2, 1, 0, 0]]);
    write(asCreator, asBrand);
  }, 900_000);
});
