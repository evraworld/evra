import { and, asc, eq, inArray } from "drizzle-orm";
import type { DB } from "@/lib/db";
import { chainAccounts, chainSigners } from "@/lib/db/schema";
import { HttpError } from "@/lib/auth/guards";
import { addressKind, walletInputProblem, type Network } from "./address";
import type { ChainAdapter, Signer } from "./index";

// Which on-chain accounts belong to which person. Public data only: the address, its network,
// and each signer's label plus its public id. Signing happens on the person's device.

export type AccountKind = "smart" | "wallet";
export type NewSigner = Omit<Signer, "id"> & { ref: string };
export type LinkedAccount = { id: string; address: string; kind: AccountKind; network: Network; createdAt: Date; signers: (Signer & { ref: string })[] };

// A smart account is a contract (C…); a connected wallet is a plain account (G…).
const ADDRESS_FOR: Record<AccountKind, "contract" | "account"> = { smart: "contract", wallet: "account" };

export async function linkAccount(db: DB, userId: string, input: { address: string; kind: AccountKind; signers?: NewSigner[] }): Promise<LinkedAccount> {
  const address = input.address.trim();
  if (addressKind(address) !== ADDRESS_FOR[input.kind]) {
    throw new HttpError(400, input.kind === "smart" ? "A smart account address starts with C." : "A wallet address starts with G.");
  }
  for (const s of input.signers ?? []) {
    if (!s.label.trim()) throw new HttpError(400, "Every signer needs a name.");
    if (s.kind === "wallet" && addressKind(s.ref) !== "account") throw new HttpError(400, "A wallet signer is a G… address.");
  }

  const id = await db.transaction(async (tx) => {
    const [row] = await tx.insert(chainAccounts).values({ userId, address, kind: input.kind }).onConflictDoNothing().returning({ id: chainAccounts.id });
    if (!row) {
      const [taken] = await tx.select({ userId: chainAccounts.userId }).from(chainAccounts).where(eq(chainAccounts.address, address)).limit(1);
      throw new HttpError(409, taken ? "This address is already linked to an account." : `You already have a ${input.kind === "smart" ? "smart account" : "wallet"} linked.`);
    }
    if (input.signers?.length) {
      await tx.insert(chainSigners).values(input.signers.map((s) => ({ accountId: row.id, kind: s.kind, label: s.label.trim(), ref: s.ref })));
    }
    return row.id;
  });
  return (await accountsFor(db, userId)).find((a) => a.id === id)!;
}

/**
 * Links the smart account a person has just created with a passkey. The browser reports the address,
 * so the chain decides: the account must exist there with that passkey, key and all, as a signer.
 * `publicKey` is the passkey's P-256 point in hex, taken from a registration this server verified.
 */
export async function createSmartAccount(db: DB, chain: ChainAdapter, userId: string, input: { address: string; label: string; credentialId: string; publicKey: string }) {
  const address = input.address.trim();
  if (addressKind(address) !== "contract") throw new HttpError(400, "A smart account address starts with C.");
  const onChain = await chain.account(address);
  const controlled = onChain?.kind === "smart" && onChain.signers.some((s) => s.kind === "passkey" && s.id === input.credentialId && s.key === input.publicKey);
  if (!controlled) throw new HttpError(400, "That account isn't on testnet with the passkey you just made. Try again.");
  return linkAccount(db, userId, { address, kind: "smart", signers: [{ kind: "passkey", label: input.label, ref: input.credentialId }] });
}

/** Links a Stellar wallet someone already uses. The wallet signs for itself, so it is its own signer. */
export async function connectWallet(db: DB, userId: string, input: string) {
  const problem = walletInputProblem(input);
  if (problem) throw new HttpError(400, problem);
  const address = input.trim();
  return linkAccount(db, userId, { address, kind: "wallet", signers: [{ kind: "wallet", label: "This wallet", ref: address }] });
}

/** Everything a person has linked, smart account first, each with its signers oldest first. */
export async function accountsFor(db: DB, userId: string): Promise<LinkedAccount[]> {
  const accounts = await db.select().from(chainAccounts).where(eq(chainAccounts.userId, userId)).orderBy(asc(chainAccounts.kind));
  if (!accounts.length) return [];
  const signers = await db
    .select()
    .from(chainSigners)
    .where(inArray(chainSigners.accountId, accounts.map((a) => a.id)))
    .orderBy(asc(chainSigners.createdAt));
  return accounts.map((a) => ({
    id: a.id,
    address: a.address,
    kind: a.kind,
    network: a.network,
    createdAt: a.createdAt,
    signers: signers.filter((s) => s.accountId === a.id).map((s) => ({ id: s.id, label: s.label, kind: s.kind, ref: s.ref })),
  }));
}

async function smartAccount(db: DB, userId: string) {
  const [acct] = await db.select().from(chainAccounts).where(and(eq(chainAccounts.userId, userId), eq(chainAccounts.kind, "smart"))).limit(1);
  if (!acct) throw new HttpError(404, "Set up your smart account first.");
  return acct;
}

/** Adds a backup signer on chain, then records it. */
export async function addSigner(db: DB, chain: ChainAdapter, userId: string, signer: NewSigner) {
  const label = signer.label.trim();
  if (!label) throw new HttpError(400, "Every signer needs a name.");
  if (signer.kind === "wallet" && addressKind(signer.ref) !== "account") throw new HttpError(400, "A wallet signer is a G… address.");
  const acct = await smartAccount(db, userId);
  const [dup] = await db.select({ id: chainSigners.id }).from(chainSigners).where(and(eq(chainSigners.accountId, acct.id), eq(chainSigners.ref, signer.ref))).limit(1);
  if (dup) throw new HttpError(409, "This signer is already on your account.");
  const tx = await chain.addSigner(acct.address, { id: signer.ref, label, kind: signer.kind });
  const [row] = await db.insert(chainSigners).values({ accountId: acct.id, kind: signer.kind, label, ref: signer.ref }).returning();
  return { signer: row, tx };
}

/** Removes a signer on chain, then from the record. The last signer stays, so the account can always sign. */
export async function removeSigner(db: DB, chain: ChainAdapter, userId: string, signerId: string) {
  return db.transaction(async (tx) => {
    // Locking the account row makes two removals at once take turns, so they can't both pass the guard.
    const [acct] = await tx.select().from(chainAccounts).where(and(eq(chainAccounts.userId, userId), eq(chainAccounts.kind, "smart"))).for("update");
    if (!acct) throw new HttpError(404, "Set up your smart account first.");
    const signers = await tx.select().from(chainSigners).where(eq(chainSigners.accountId, acct.id));
    const target = signers.find((s) => s.id === signerId);
    if (!target) throw new HttpError(404, "That signer isn't on your account.");
    if (signers.length === 1) throw new HttpError(409, "This is your last signer. Add a backup before you remove it.");
    const ref = await chain.removeSigner(acct.address, target.ref);
    await tx.delete(chainSigners).where(eq(chainSigners.id, target.id));
    return ref;
  });
}

/** Testnet only: funds one of the person's linked accounts with Friendbot XLM and test USDC, once. */
export async function fundTestAccount(db: DB, chain: ChainAdapter, userId: string, accountId: string) {
  const [acct] = await db.select().from(chainAccounts).where(and(eq(chainAccounts.id, accountId), eq(chainAccounts.userId, userId))).limit(1);
  if (!acct) throw new HttpError(404, "That account isn't yours.");
  if (acct.network !== "testnet" || chain.network !== "testnet") throw new HttpError(400, "Test funds exist only on testnet.");
  const b = await chain.balances(acct.address);
  if (b.usdcCents > 0 || Number(b.xlm) > 0) throw new HttpError(409, "This account already has test funds.");
  return chain.fundTestAccount(acct.address);
}
