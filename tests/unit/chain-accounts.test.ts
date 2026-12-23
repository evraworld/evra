import { randomBytes } from "node:crypto";
import { getTableColumns, sql } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { getDb, type DB } from "@/lib/db";
import { chainAccounts, chainSigners } from "@/lib/db/schema";
import { encodeAddress } from "@/lib/chain/address";
import { accountsFor, addSigner, confirmPasskeyAdded, confirmSignerRemoved, connectWallet, createSmartAccount, disconnectWallet, fundTestAccount, linkAccount, removeSigner, signingDevice } from "@/lib/chain/accounts";
import { birthOf, deviceCredential, p256FromSpki, type Birth } from "@/lib/chain/device";
import type { ChainAdapter, Signer } from "@/lib/chain";
import { p256Point } from "@/lib/auth/passkeys";
import { simulatedChain } from "@/lib/chain/simulated";
import { findOrCreateUser } from "@/lib/users";
import { latestTo } from "@/lib/messages";

const smart = () => encodeAddress("contract", randomBytes(32));
const wallet = () => encodeAddress("account", randomBytes(32));
const SEED = "SBGWSG6BTNCKCOB3DIFBGCVMUPQFYPA2G4O34RMTB343OYPXU5DJDVMN";

async function person(email: string) {
  const db = await getDb();
  return { db, userId: (await findOrCreateUser(db, email)).user.id };
}

describe("chain accounts", () => {
  it("links a smart account with its signers and reads it back", async () => {
    const { db, userId } = await person("linker@example.com");
    const address = smart();
    const linked = await linkAccount(db, userId, {
      address,
      kind: "smart",
      signers: [{ kind: "passkey", label: "Phone", ref: "cred-phone" }, { kind: "passkey", label: "Laptop", ref: "cred-laptop" }],
    });
    expect(linked).toMatchObject({ address, kind: "smart", network: "testnet" });
    expect(linked.signers.map((s) => s.label)).toEqual(["Phone", "Laptop"]);
    expect(await accountsFor(db, userId)).toEqual([linked]);
  });

  it("lists the smart account before a connected wallet", async () => {
    const { db, userId } = await person("both@example.com");
    await linkAccount(db, userId, { address: wallet(), kind: "wallet" });
    await linkAccount(db, userId, { address: smart(), kind: "smart" });
    expect((await accountsFor(db, userId)).map((a) => a.kind)).toEqual(["smart", "wallet"]);
  });

  it("refuses the wrong kind of address, a typo and a secret seed", async () => {
    const { db, userId } = await person("careful@example.com");
    await expect(linkAccount(db, userId, { address: wallet(), kind: "smart" })).rejects.toMatchObject({ status: 400 });
    await expect(linkAccount(db, userId, { address: smart(), kind: "wallet" })).rejects.toMatchObject({ status: 400 });
    await expect(linkAccount(db, userId, { address: SEED, kind: "wallet" })).rejects.toMatchObject({ status: 400 });
    const a = smart();
    await expect(linkAccount(db, userId, { address: a.slice(0, -1) + (a.endsWith("A") ? "B" : "A"), kind: "smart" })).rejects.toMatchObject({ status: 400 });
    await expect(linkAccount(db, userId, { address: smart(), kind: "smart", signers: [{ kind: "wallet", label: "Seed", ref: SEED }] })).rejects.toMatchObject({ status: 400 });
    expect(await accountsFor(db, userId)).toEqual([]);
  });

  it("keeps one address to one person, and one account of each kind per person", async () => {
    const a = await person("first@example.com");
    const b = await person("second@example.com");
    const address = smart();
    await linkAccount(a.db, a.userId, { address, kind: "smart" });
    await expect(linkAccount(b.db, b.userId, { address, kind: "smart" })).rejects.toMatchObject({ status: 409, message: /already linked to an account/ });
    await expect(linkAccount(a.db, a.userId, { address: smart(), kind: "smart" })).rejects.toMatchObject({ status: 409, message: /already have a smart account/ });
  });

  it("rolls back the account when a signer can't be saved", async () => {
    const { db, userId } = await person("rollback@example.com");
    const signers = [{ kind: "passkey" as const, label: "Phone", ref: "same" }, { kind: "passkey" as const, label: "Twin", ref: "same" }];
    await expect(linkAccount(db, userId, { address: smart(), kind: "smart", signers })).rejects.toThrow();
    expect(await accountsFor(db, userId)).toEqual([]);
  });
});

const KEY = "04" + "ab".repeat(64);
const passkey: Signer = { id: "cred-phone", label: "Passkey", kind: "passkey", key: KEY, rule: 0 };
const BIRTH: Birth = { credentialId: passkey.id, wasmHash: "aa".repeat(32), txHash: "bb".repeat(32), ledger: 1234, constructorArgsHash: "cc".repeat(32) };
// A chain that holds one smart account with the given signers, and nothing else.
const chainWith = (address: string, signers: Signer[]): ChainAdapter => ({ ...simulatedChain(), account: async (a) => (a === address ? { address, kind: "smart", signers } : null) });

describe("create a smart account with a passkey", () => {
  const claim = (address: string) => ({ address, label: "Phone", credentialId: passkey.id, publicKey: KEY, birth: BIRTH });

  it("links the account once the chain shows the passkey as its signer", async () => {
    const { db, userId } = await person("creator-signup@example.com");
    const address = smart();
    const linked = await createSmartAccount(db, chainWith(address, [passkey]), userId, claim(address));
    expect(linked).toMatchObject({ address, kind: "smart" });
    expect(linked.signers).toMatchObject([{ kind: "passkey", label: "Phone", ref: "cred-phone" }]);
    // The public creation record is kept, so another device can check the account before it signs.
    expect(linked.birth).toEqual(BIRTH);
  });

  it("refuses a creation record that names another passkey", async () => {
    const { db, userId } = await person("wrong-birth@example.com");
    const address = smart();
    await expect(createSmartAccount(db, chainWith(address, [passkey]), userId, { ...claim(address), birth: { ...BIRTH, credentialId: "cred-other" } })).rejects.toMatchObject({ status: 400 });
    expect(await accountsFor(db, userId)).toEqual([]);
  });

  it("refuses an address that isn't a smart account on chain", async () => {
    const { db, userId } = await person("nowhere@example.com");
    await expect(createSmartAccount(db, chainWith(smart(), [passkey]), userId, claim(smart()))).rejects.toMatchObject({ status: 400 });
    await expect(createSmartAccount(db, chainWith(smart(), [passkey]), userId, claim(wallet()))).rejects.toMatchObject({ status: 400 });
  });

  it("refuses someone else's account, even when the passkey id is copied", async () => {
    const { db, userId } = await person("squatter@example.com");
    const address = smart();
    const theirs = chainWith(address, [{ ...passkey, key: "04" + "cd".repeat(64) }]);
    await expect(createSmartAccount(db, theirs, userId, claim(address))).rejects.toMatchObject({ status: 400 });
    await expect(createSmartAccount(db, chainWith(address, [{ ...passkey, id: "cred-other" }]), userId, claim(address))).rejects.toMatchObject({ status: 400 });
    expect(await accountsFor(db, userId)).toEqual([]);
  });

  it("reads a passkey's public key the way the chain stores it", () => {
    const [x, y] = [new Uint8Array(32).fill(1), new Uint8Array(32).fill(2)];
    // A COSE EC2 key: {1: 2, 3: -7, -1: 1, -2: x, -3: y}
    const cose = Buffer.concat([Buffer.from("a5010203262001215820", "hex"), x, Buffer.from("225820", "hex"), y]);
    expect(p256Point(cose)).toBe("04" + "01".repeat(32) + "02".repeat(32));
    // The same key marked as RS256 is not one Stellar can verify.
    const rsa = Buffer.concat([Buffer.from("a50102033901002001215820", "hex"), x, Buffer.from("225820", "hex"), y]);
    expect(() => p256Point(rsa)).toThrow(/can't sign on Stellar/);
  });
});

describe("backup passkeys on testnet, where the device signs and the server only confirms", () => {
  const laptop: Signer = { id: "cred-laptop", label: "Passkey", kind: "passkey", key: "04" + "cd".repeat(64), rule: 1 };
  const added = { label: "Laptop", credentialId: laptop.id, publicKey: laptop.key! };
  async function owner(email: string) {
    const { db, userId } = await person(email);
    const address = smart();
    await createSmartAccount(db, chainWith(address, [passkey]), userId, { address, label: "Phone", credentialId: passkey.id, publicKey: KEY, birth: BIRTH });
    return { db, userId, address };
  }
  const labels = async (db: Awaited<ReturnType<typeof getDb>>, userId: string) => (await accountsFor(db, userId))[0].signers.map((s) => s.label);

  it("records a backup once the chain shows that passkey on the account", async () => {
    const { db, userId, address } = await owner("backup-added@example.com");
    await confirmPasskeyAdded(db, chainWith(address, [passkey, laptop]), userId, added);
    expect(await labels(db, userId)).toEqual(["Phone", "Laptop"]);
    await expect(confirmPasskeyAdded(db, chainWith(address, [passkey, laptop]), userId, added)).rejects.toMatchObject({ status: 409 });
  });

  it("refuses a backup the chain doesn't show, or shows with another key", async () => {
    const { db, userId, address } = await owner("backup-missing@example.com");
    await expect(confirmPasskeyAdded(db, chainWith(address, [passkey]), userId, added)).rejects.toMatchObject({ status: 400 });
    await expect(confirmPasskeyAdded(db, chainWith(address, [passkey, { ...laptop, key: KEY }]), userId, added)).rejects.toMatchObject({ status: 400 });
    await expect(confirmPasskeyAdded(db, chainWith(address, [passkey, laptop]), userId, { ...added, label: " " })).rejects.toMatchObject({ status: 400 });
    expect(await labels(db, userId)).toEqual(["Phone"]);
  });

  it("drops a signer from the record only after the chain has dropped it", async () => {
    const { db, userId, address } = await owner("backup-removed@example.com");
    await confirmPasskeyAdded(db, chainWith(address, [passkey, laptop]), userId, added);
    const [phone] = (await accountsFor(db, userId))[0].signers;
    await expect(confirmSignerRemoved(db, chainWith(address, [passkey, laptop]), userId, phone.id)).rejects.toMatchObject({ status: 409 });
    expect(await labels(db, userId)).toEqual(["Phone", "Laptop"]);
    await confirmSignerRemoved(db, chainWith(address, [laptop]), userId, phone.id);
    expect(await labels(db, userId)).toEqual(["Laptop"]);
  });

  it("refuses to drop someone else's signer", async () => {
    const mine = await owner("backup-mine@example.com");
    const theirs = await owner("backup-theirs@example.com");
    const [signer] = (await accountsFor(theirs.db, theirs.userId))[0].signers;
    await expect(confirmSignerRemoved(mine.db, chainWith(mine.address, []), mine.userId, signer.id)).rejects.toMatchObject({ status: 404 });
  });
});

describe("disconnecting a wallet", () => {
  it("frees the address and tells the owner", async () => {
    const { db, userId } = await person("unlink@example.com");
    const address = wallet();
    await connectWallet(db, userId, address);
    await disconnectWallet(db, userId);
    expect(await accountsFor(db, userId)).toEqual([]);
    expect((await latestTo(db, "unlink@example.com"))[0].subject).toMatch(/wallet G.{3}….{4} was disconnected/);
    const other = await person("next-owner@example.com");
    await connectWallet(db, other.userId, address);
    expect((await accountsFor(db, other.userId))[0].address).toBe(address);
    await expect(disconnectWallet(db, userId)).rejects.toMatchObject({ status: 404 });
  });

  it("leaves a smart account alone", async () => {
    const { db, userId } = await person("keep-smart@example.com");
    await linkAccount(db, userId, { address: smart(), kind: "smart" });
    await connectWallet(db, userId, wallet());
    await disconnectWallet(db, userId);
    expect((await accountsFor(db, userId)).map((a) => a.kind)).toEqual(["smart"]);
  });
});

describe("telling people their account changed", () => {
  const told = async (db: DB, email: string) => (await latestTo(db, email)).map((m) => m.subject);

  it("emails the owner when an account, a wallet or a signer is added, and when one is removed", async () => {
    const email = "told@example.com";
    const { db, userId } = await person(email);
    const address = smart();
    await createSmartAccount(db, chainWith(address, [passkey]), userId, { address, label: "Phone", credentialId: passkey.id, publicKey: KEY, birth: BIRTH });
    expect(await told(db, email)).toEqual([expect.stringMatching(/smart account.*set up/i)]);
    await connectWallet(db, userId, wallet());
    expect((await told(db, email))[0]).toMatch(/wallet G.{3}….{4} was connected/);
    const laptop = { ...passkey, id: "cred-laptop" };
    await confirmPasskeyAdded(db, chainWith(address, [passkey, laptop]), userId, { label: "Laptop", credentialId: laptop.id, publicKey: KEY });
    expect((await told(db, email))[0]).toMatch(/Laptop can now sign/);
    const phone = (await accountsFor(db, userId))[0].signers.find((s) => s.label === "Phone")!;
    await confirmSignerRemoved(db, chainWith(address, [laptop]), userId, phone.id);
    expect((await told(db, email))[0]).toMatch(/Phone can no longer sign/);
  });

  it("says nothing when the change is refused", async () => {
    const email = "refused@example.com";
    const { db, userId } = await person(email);
    await expect(connectWallet(db, userId, "not a wallet")).rejects.toThrow();
    expect(await told(db, email)).toEqual([]);
  });
});

describe("what a device is told when someone is about to sign", () => {
  it("is the account's passkeys as the chain has them now", async () => {
    const { db, userId } = await person("signs-now@example.com");
    const address = smart();
    await createSmartAccount(db, chainWith(address, [passkey]), userId, { address, label: "Phone", credentialId: passkey.id, publicKey: KEY, birth: BIRTH });
    const added = { ...passkey, id: "cred-new", rule: 9 };
    expect(await signingDevice(db, chainWith(address, [passkey, added]), userId)).toEqual({ address, birth: BIRTH, passkeys: [{ id: passkey.id, key: KEY, rule: 0 }, { id: "cred-new", key: KEY, rule: 9 }] });
  });

  it("is just the address for a connected wallet, which signs in its own app", async () => {
    const { db, userId } = await person("signs-wallet@example.com");
    const address = wallet();
    await connectWallet(db, userId, address);
    expect(await signingDevice(db, chainWith(smart(), []), userId)).toEqual({ address, wallet: true });
  });

  it("tells a missing account from a network that didn't answer", async () => {
    const none = await person("no-account@example.com");
    await expect(signingDevice(none.db, chainWith(smart(), [passkey]), none.userId)).rejects.toMatchObject({ status: 409, message: /Set up a smart account/ });
    const { db, userId } = await person("network-down@example.com");
    const address = smart();
    await createSmartAccount(db, chainWith(address, [passkey]), userId, { address, label: "Phone", credentialId: passkey.id, publicKey: KEY, birth: BIRTH });
    await expect(signingDevice(db, chainWith(smart(), []), userId)).rejects.toMatchObject({ status: 503, message: /didn't answer/ });
  });
});

describe("what a device stores to sign for an account", () => {
  const account = { address: smart(), birth: BIRTH };

  it("marks the passkey that created the account as primary and any other as a backup on its own rule", () => {
    expect(deviceCredential(account, { id: passkey.id, key: KEY, rule: 0 })).toMatchObject({ isPrimary: true, contractId: account.address, creationLedger: 1234, birthConstructorArgsHash: BIRTH.constructorArgsHash });
    const backup = deviceCredential(account, { id: "cred-laptop", key: "04" + "cd".repeat(64), rule: 1 });
    expect(backup).toMatchObject({ isPrimary: false, contextRuleId: 1, associationVerified: true, birthWasmHash: BIRTH.wasmHash });
    expect(Buffer.from(backup.publicKey).toString("hex")).toBe("04" + "cd".repeat(64));
  });

  it("reads the creation record from the creating device, and refuses a half-finished one", () => {
    const stored = deviceCredential(account, { id: passkey.id, key: KEY, rule: 0 });
    expect(birthOf(stored)).toEqual(BIRTH);
    expect(() => birthOf({ ...stored, creationTransactionHash: undefined })).toThrow(/isn't confirmed/);
  });

  it("reads a new passkey's public key from the browser's encoding", async () => {
    const { publicKey } = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign"]);
    const spki = Buffer.from(await crypto.subtle.exportKey("spki", publicKey)).toString("base64url");
    const raw = Buffer.from(await crypto.subtle.exportKey("raw", publicKey)).toString("hex");
    expect(await p256FromSpki(spki)).toBe(raw);
  });
});

describe("connect an existing wallet", () => {
  it("links a pasted G address with the wallet as its own signer", async () => {
    const { db, userId } = await person("haswallet@example.com");
    const address = wallet();
    const linked = await connectWallet(db, userId, `  ${address}
`);
    expect(linked).toMatchObject({ address, kind: "wallet", signers: [{ kind: "wallet", ref: address, label: "This wallet" }] });
  });

  it("explains a secret key, a contract address and a second wallet", async () => {
    const { db, userId } = await person("pasted@example.com");
    await expect(connectWallet(db, userId, SEED)).rejects.toMatchObject({ status: 400, message: /secret key/ });
    await expect(connectWallet(db, userId, smart())).rejects.toMatchObject({ status: 400, message: /contract address/ });
    await connectWallet(db, userId, wallet());
    await expect(connectWallet(db, userId, wallet())).rejects.toMatchObject({ status: 409, message: /already have a wallet/ });
  });
});

describe("backup signers", () => {
  const setup = async (email: string) => {
    const p = await person(email);
    const chain = simulatedChain();
    const acct = await linkAccount(p.db, p.userId, { address: smart(), kind: "smart", signers: [{ kind: "passkey", label: "Phone", ref: `${email}-phone` }] });
    await chain.addSigner(acct.address, { id: `${email}-phone`, label: "Phone", kind: "passkey" });
    return { ...p, chain, acct };
  };

  it("adds a backup on chain and on record, then removes the first", async () => {
    const { db, userId, chain, acct } = await setup("backup@example.com");
    const { signer, tx } = await addSigner(db, chain, userId, { kind: "passkey", label: " Laptop ", ref: "backup-laptop" });
    expect(tx.hash).toMatch(/^[0-9a-f]{64}$/);
    expect(signer.label).toBe("Laptop");
    expect((await chain.account(acct.address))?.signers).toHaveLength(2);
    await removeSigner(db, chain, userId, acct.signers[0].id);
    expect((await accountsFor(db, userId))[0].signers.map((s) => s.label)).toEqual(["Laptop"]);
    expect((await chain.account(acct.address))?.signers.map((s) => s.id)).toEqual(["backup-laptop"]);
  });

  it("never removes the last signer, on record or on chain", async () => {
    const { db, userId, chain, acct } = await setup("last@example.com");
    await expect(removeSigner(db, chain, userId, acct.signers[0].id)).rejects.toMatchObject({ status: 409, message: /last signer/ });
    expect((await accountsFor(db, userId))[0].signers).toHaveLength(1);
    expect((await chain.account(acct.address))?.signers).toHaveLength(1);
  });

  it("lets only one of two removals at once go through", async () => {
    const { db, userId, chain } = await setup("race@example.com");
    await addSigner(db, chain, userId, { kind: "passkey", label: "Laptop", ref: "race-laptop" });
    const [a, b] = (await accountsFor(db, userId))[0].signers;
    const results = await Promise.allSettled([removeSigner(db, chain, userId, a.id), removeSigner(db, chain, userId, b.id)]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect((await accountsFor(db, userId))[0].signers).toHaveLength(1);
  });

  it("refuses duplicates, bad wallets, someone else's signer and people with no smart account", async () => {
    const { db, userId, chain, acct } = await setup("guard@example.com");
    await expect(addSigner(db, chain, userId, { kind: "passkey", label: "Again", ref: "guard@example.com-phone" })).rejects.toMatchObject({ status: 409 });
    await expect(addSigner(db, chain, userId, { kind: "wallet", label: "Seed", ref: SEED })).rejects.toMatchObject({ status: 400 });
    await expect(addSigner(db, chain, userId, { kind: "passkey", label: "  ", ref: "blank" })).rejects.toMatchObject({ status: 400 });
    const other = await setup("other@example.com");
    await expect(removeSigner(other.db, other.chain, other.userId, acct.signers[0].id)).rejects.toMatchObject({ status: 404 });
    const none = await person("nobody@example.com");
    await expect(addSigner(none.db, chain, none.userId, { kind: "passkey", label: "Phone", ref: "x" })).rejects.toMatchObject({ status: 404 });
  });
});

describe("no column can hold a secret", () => {
  it("has no key, seed or secret columns", () => {
    const names = [...Object.values(getTableColumns(chainAccounts)), ...Object.values(getTableColumns(chainSigners))].map((c) => c.name);
    for (const n of names) expect(n).not.toMatch(/key|seed|secret|mnemonic|private/i);
  });

  it("refuses a secret seed at the database, even past the service", async () => {
    const { db, userId } = await person("bypass@example.com");
    await expect(db.insert(chainAccounts).values({ userId, address: SEED, kind: "wallet" })).rejects.toThrow();
    const [acct] = await db.insert(chainAccounts).values({ userId, address: smart(), kind: "smart" }).returning();
    await expect(db.insert(chainSigners).values({ accountId: acct.id, kind: "passkey", label: "x", ref: SEED })).rejects.toThrow();
    await expect(db.insert(chainSigners).values({ accountId: acct.id, kind: "wallet", label: "x", ref: "not-an-address" })).rejects.toThrow();
    const [{ n }] = await db.execute<{ n: number }>(sql`select count(*)::int as n from chain_signers where account_id = ${acct.id}`).then((r) => r.rows);
    expect(n).toBe(0);
  });
});

describe("test funds", () => {
  it("funds the person's own account once and shows the balances", async () => {
    const { db, userId } = await person("funder@example.com");
    const chain = simulatedChain();
    const acct = await linkAccount(db, userId, { address: smart(), kind: "smart" });
    const tx = await fundTestAccount(db, chain, userId, acct.id);
    expect(tx.hash).toMatch(/^[0-9a-f]{64}$/);
    expect((await chain.balances(acct.address)).usdcCents).toBeGreaterThan(0);
    await expect(fundTestAccount(db, chain, userId, acct.id)).rejects.toThrow(/already has test funds/);
  });

  it("refuses someone else's account", async () => {
    const owner = await person("owner-funds@example.com");
    const other = await person("other-funds@example.com");
    const acct = await linkAccount(owner.db, owner.userId, { address: wallet(), kind: "wallet" });
    await expect(fundTestAccount(other.db, simulatedChain(), other.userId, acct.id)).rejects.toThrow(/isn't yours/);
  });
});
