import { asc, eq, inArray } from "drizzle-orm";
import type { DB } from "@/lib/db";
import { chainAccounts, chainSigners } from "@/lib/db/schema";
import { HttpError } from "@/lib/auth/guards";
import { addressKind, type Network } from "./address";
import type { Signer } from "./index";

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
