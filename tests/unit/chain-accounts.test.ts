import { randomBytes } from "node:crypto";
import { getTableColumns, sql } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { getDb } from "@/lib/db";
import { chainAccounts, chainSigners } from "@/lib/db/schema";
import { encodeAddress } from "@/lib/chain/address";
import { accountsFor, linkAccount } from "@/lib/chain/accounts";
import { findOrCreateUser } from "@/lib/users";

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
