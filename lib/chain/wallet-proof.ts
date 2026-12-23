import { Account, Keypair, Operation, TransactionBuilder, type Transaction } from "@stellar/stellar-sdk";
import { hmac, safeEqual } from "@/lib/crypto";
import { TESTNET } from "./testnet";

// Linking a wallet decides where someone is paid and which public record is theirs. So they prove they hold
// it, by signing this. It can never be sent to the network: no account is ever at sequence number 0.

const VALID_SECS = 10 * 60;
const expected = (userId: string, address: string, until: string) => hmac(`wallet:${userId}:${address}:${until}`);

/** What the wallet signs to be linked to this person, as a transaction every wallet can show and sign. */
export function walletChallenge(userId: string, address: string, now = new Date()): string {
  const until = Math.floor(now.getTime() / 1000) + VALID_SECS;
  return new TransactionBuilder(new Account(address, "-1"), { fee: "100", networkPassphrase: TESTNET.networkPassphrase, timebounds: { minTime: 0, maxTime: until } })
    .addOperation(Operation.manageData({ name: "Link this wallet to EVRA", value: expected(userId, address, String(until)) }))
    .build()
    .toXdr();
}

/** Whether `signed` is this person's challenge, in time and signed by the wallet itself. */
export function provesWallet(userId: string, address: string, signed: string, now = new Date()): boolean {
  try {
    const tx = TransactionBuilder.fromXdr(signed, TESTNET.networkPassphrase) as Transaction;
    const until = tx.timeBounds?.maxTime ?? "0";
    const [op] = tx.operations;
    const ours = tx.source === address && op?.type === "manageData" && !!op.value && safeEqual(new TextDecoder().decode(op.value), expected(userId, address, until));
    return ours && Number(until) * 1000 > now.getTime() && tx.signatures.some((s) => Keypair.fromPublicKey(address).verify(tx.hash(), s.signature.toBytes()));
  } catch {
    return false; // not a transaction at all
  }
}
