import { and, asc, eq, inArray, or } from "drizzle-orm";
import type { DB } from "@/lib/db";
import { chainAccounts, chainSigners, dealEscrows, passkeys, users } from "@/lib/db/schema";
import { HttpError } from "@/lib/auth/guards";
import { send } from "@/lib/messages";
import { addressKind, shortAddress, walletInputProblem, type Network } from "./address";
import type { Birth, DeviceAccount } from "./device";
import type { SigningAccount } from "./wallet";
import type { Account, ChainAdapter, Signer } from "./index";

// Which on-chain accounts belong to which person. Public data only: the address, its network,
// and each signer's label plus its public id. Signing happens on the person's device.

export type AccountKind = "smart" | "wallet";
export type NewSigner = Omit<Signer, "id"> & { ref: string };
export type LinkedAccount = { id: string; address: string; kind: AccountKind; network: Network; createdAt: Date; birth: Birth | null; signers: (Signer & { ref: string })[] };

// A smart account is a contract (C…); a connected wallet is a plain account (G…).
const ADDRESS_FOR: Record<AccountKind, "contract" | "account"> = { smart: "contract", wallet: "account" };

// Someone who got into a person's EVRA session could change where they are paid next. So every change to who
// signs or is paid is emailed to them.
export async function tellOwner(db: DB, userId: string, what: string) {
  const [owner] = await db.select({ email: users.email, locale: users.locale }).from(users).where(eq(users.id, userId)).limit(1);
  if (owner) await send(db, { to: owner.email, template: "account_change", locale: owner.locale, data: { what, url: `${process.env.APP_ORIGIN ?? "http://localhost:3000"}/me` } });
}

export async function linkAccount(db: DB, userId: string, input: { address: string; kind: AccountKind; signers?: NewSigner[]; birth?: Birth }): Promise<LinkedAccount> {
  const address = input.address.trim();
  if (addressKind(address) !== ADDRESS_FOR[input.kind]) {
    throw new HttpError(400, input.kind === "smart" ? "A smart account address starts with C." : "A wallet address starts with G.");
  }
  for (const s of input.signers ?? []) {
    if (!s.label.trim()) throw new HttpError(400, "Every signer needs a name.");
    if (s.kind === "wallet" && addressKind(s.ref) !== "account") throw new HttpError(400, "A wallet signer is a G… address.");
  }

  const id = await db.transaction(async (tx) => {
    const [row] = await tx.insert(chainAccounts).values({ userId, address, kind: input.kind, birth: input.birth }).onConflictDoNothing().returning({ id: chainAccounts.id });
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
 * `birth` is the account's public creation record, kept so the person's other devices can sign too.
 */
export async function createSmartAccount(db: DB, chain: ChainAdapter, userId: string, input: { address: string; label: string; credentialId: string; publicKey: string; birth: Birth }) {
  const address = input.address.trim();
  if (addressKind(address) !== "contract") throw new HttpError(400, "A smart account address starts with C.");
  const onChain = await chain.account(address);
  const controlled = onChain?.kind === "smart" && onChain.signers.some((s) => s.kind === "passkey" && s.id === input.credentialId && s.key === input.publicKey);
  if (!controlled) throw new HttpError(400, "That account isn't on testnet with the passkey you just made. Try again.");
  if (input.birth.credentialId !== input.credentialId) throw new HttpError(400, "That account wasn't created with the passkey you just made. Try again.");
  const account = await linkAccount(db, userId, { address, kind: "smart", birth: input.birth, signers: [{ kind: "passkey", label: input.label, ref: input.credentialId }] });
  await tellOwner(db, userId, `A smart account was set up for your deal payments, signed for by ${input.label}.`);
  return account;
}

/** Links a Stellar wallet someone already uses. The wallet signs for itself, so it is its own signer. */
export async function connectWallet(db: DB, userId: string, input: string) {
  const problem = walletInputProblem(input);
  if (problem) throw new HttpError(400, problem);
  const address = input.trim();
  const account = await linkAccount(db, userId, { address, kind: "wallet", signers: [{ kind: "wallet", label: "This wallet", ref: address }] });
  await tellOwner(db, userId, `The wallet ${shortAddress(address)} was connected for your deal payments.`);
  return account;
}

/** Forgets a connected wallet. Nothing happens on chain: the wallet and what is in it stay its owner's. */
export async function disconnectWallet(db: DB, userId: string) {
  const [gone] = await db.delete(chainAccounts).where(and(eq(chainAccounts.userId, userId), eq(chainAccounts.kind, "wallet"))).returning();
  if (!gone) throw new HttpError(404, "You have no wallet connected.");
  await db.delete(chainSigners).where(eq(chainSigners.accountId, gone.id));
  await tellOwner(db, userId, `The wallet ${shortAddress(gone.address)} was disconnected from your deal payments.`);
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
    birth: a.birth,
    signers: signers.filter((s) => s.accountId === a.id).map((s) => ({ id: s.id, label: s.label, kind: s.kind, ref: s.ref })),
  }));
}

async function smartAccount(db: DB, userId: string) {
  const [acct] = await db.select().from(chainAccounts).where(and(eq(chainAccounts.userId, userId), eq(chainAccounts.kind, "smart"))).limit(1);
  if (!acct) throw new HttpError(404, "Set up your smart account first.");
  return acct;
}

const added = (label: string) => `${label} can now sign for your account.`;
const removed = (label: string) => `${label} can no longer sign for your account, or sign in with its passkey.`;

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
  await tellOwner(db, userId, added(label));
  return { signer: row, tx };
}

// The same passkey signs in to EVRA, so a removed device loses that too.
async function dropSigner(db: Pick<DB, "delete">, userId: string, signer: { id: string; ref: string }) {
  await db.delete(chainSigners).where(eq(chainSigners.id, signer.id));
  await db.delete(passkeys).where(and(eq(passkeys.id, signer.ref), eq(passkeys.userId, userId)));
}

/** Removes a signer on chain, then from the record. The last signer stays, so the account can always sign. */
export async function removeSigner(db: DB, chain: ChainAdapter, userId: string, signerId: string) {
  const { ref, label } = await db.transaction(async (tx) => {
    // Locking the account row makes two removals at once take turns, so they can't both pass the guard.
    const [acct] = await tx.select().from(chainAccounts).where(and(eq(chainAccounts.userId, userId), eq(chainAccounts.kind, "smart"))).for("update");
    if (!acct) throw new HttpError(404, "Set up your smart account first.");
    const signers = await tx.select().from(chainSigners).where(eq(chainSigners.accountId, acct.id));
    const target = signers.find((s) => s.id === signerId);
    if (!target) throw new HttpError(404, "That signer isn't on your account.");
    if (signers.length === 1) throw new HttpError(409, "This is your last signer. Add a backup before you remove it.");
    const ref = await chain.removeSigner(acct.address, target.ref);
    await dropSigner(tx, userId, target);
    return { ref, label: target.label };
  });
  await tellOwner(db, userId, removed(label));
  return ref;
}

// On Stellar testnet only the person's device can change who signs: the server holds no key. The device
// makes the change first, then these two bring the record in line, and the chain decides what is true.

/** Records a backup passkey once the chain shows it on the person's smart account, key and all. */
export async function confirmPasskeyAdded(db: DB, chain: ChainAdapter, userId: string, input: { label: string; credentialId: string; publicKey: string }) {
  const label = input.label.trim();
  if (!label) throw new HttpError(400, "Every signer needs a name.");
  const acct = await smartAccount(db, userId);
  const onChain = await chain.account(acct.address);
  if (!onChain?.signers.some((s) => s.kind === "passkey" && s.id === input.credentialId && s.key === input.publicKey)) {
    throw new HttpError(400, "That passkey isn't on your account on testnet yet. Try again.");
  }
  const [row] = await db.insert(chainSigners).values({ accountId: acct.id, kind: "passkey", label, ref: input.credentialId }).onConflictDoNothing().returning();
  if (!row) throw new HttpError(409, "This signer is already on your account.");
  await tellOwner(db, userId, added(label));
  return row;
}

/** Drops a signer from the record once the chain no longer lists it. */
export async function confirmSignerRemoved(db: DB, chain: ChainAdapter, userId: string, signerId: string) {
  const acct = await smartAccount(db, userId);
  const [target] = await db.select().from(chainSigners).where(and(eq(chainSigners.id, signerId), eq(chainSigners.accountId, acct.id))).limit(1);
  if (!target) throw new HttpError(404, "That signer isn't on your account.");
  const onChain = await chain.account(acct.address);
  if (!onChain || onChain.signers.some((s) => s.id === target.ref)) throw new HttpError(409, "That signer is still on your account on testnet. Try again.");
  await db.transaction((tx) => dropSigner(tx, userId, target));
  await tellOwner(db, userId, removed(target.label));
}

/** Whether money has gone into a deal from or for this account. An escrow nobody has paid into yet doesn't count. */
export async function usedByDeal(db: DB, chain: ChainAdapter, address: string) {
  const escrows = await db.select({ contractId: dealEscrows.contractId, state: dealEscrows.state }).from(dealEscrows).where(or(eq(dealEscrows.funder, address), eq(dealEscrows.receiver, address)));
  for (const e of escrows) if (e.state !== "unfunded" || (await chain.escrow(e.contractId))) return true;
  return false;
}

/**
 * Takes a smart account off this EVRA account, along with the passkeys that came with it, so its owner can set up
 * another. That is how they get rid of one an intruder set up. Nothing happens on chain.
 */
export async function removeSmartAccount(db: DB, chain: ChainAdapter, userId: string) {
  const acct = await smartAccount(db, userId);
  if (await usedByDeal(db, chain, acct.address)) throw new HttpError(409, "A deal uses this account, so it can't be removed.");
  await db.transaction(async (tx) => {
    for (const s of await tx.select().from(chainSigners).where(eq(chainSigners.accountId, acct.id))) await dropSigner(tx, userId, s);
    await tx.delete(chainAccounts).where(eq(chainAccounts.id, acct.id));
  });
  await tellOwner(db, userId, `The smart account ${shortAddress(acct.address)} was removed from your deal payments.`);
}

/** What a person's device needs to sign with this account, or undefined for one without a creation record. */
export function deviceAccount(onChain: Account, account: Pick<LinkedAccount, "address" | "birth">): DeviceAccount | undefined {
  if (!account.birth) return undefined;
  const passkeys = onChain.signers.flatMap((s) => (s.kind === "passkey" && s.key && s.rule !== undefined ? [{ id: s.id, key: s.key, rule: s.rule }] : []));
  return { address: account.address, birth: account.birth, passkeys };
}

/**
 * What the device of the person about to sign needs. `address` picks one of their accounts, the smart account
 * by default. A smart account is read from the chain at that moment, because its passkeys can change without EVRA.
 */
export async function signingDevice(db: DB, chain: ChainAdapter, userId: string, address?: string): Promise<SigningAccount> {
  const accounts = await accountsFor(db, userId);
  const account = address ? accounts.find((a) => a.address === address) : accounts[0];
  if (account?.kind === "wallet") return { address: account.address, wallet: true };
  if (!account?.birth) throw new HttpError(409, "This account can't sign here. Set up a smart account or connect a wallet first: Me, then Account and signers.");
  // EVRA checked this account when it was linked, so finding none now means the network didn't answer.
  const onChain = await chain.account(account.address);
  if (!onChain) throw new HttpError(503, "Stellar testnet didn't answer. Nothing changed. Try again in a minute.");
  return deviceAccount(onChain, account)!;
}

/** One rule on a smart account that EVRA has no record of. `shared` means a device on record signs under it too. */
export type Unrecognised = { rule: number; ids: string[]; shared: boolean };

/**
 * What can act for an account without being on record. Anyone holding a lost device's passkey can add a
 * signer straight on the chain, so the owner has to see it to remove it.
 */
export function unrecognised(onChain: Account, onRecord: string[]): Unrecognised[] {
  const known = new Set(onRecord);
  const byRule = new Map<number, Unrecognised>();
  for (const s of [...onChain.signers.map((s) => ({ rule: s.rule ?? 0, id: s.id })), ...(onChain.others ?? [])]) {
    const row = byRule.get(s.rule) ?? { rule: s.rule, ids: [], shared: false };
    if (known.has(s.id)) row.shared = true;
    else row.ids.push(s.id);
    byRule.set(s.rule, row);
  }
  return [...byRule.values()].filter((r) => r.ids.length).sort((a, b) => a.rule - b.rule);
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
