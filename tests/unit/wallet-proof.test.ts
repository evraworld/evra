import { Keypair, TransactionBuilder, type Transaction } from "@stellar/stellar-sdk";
import { describe, expect, it } from "vitest";
import { TESTNET } from "@/lib/chain/testnet";
import { provesWallet, walletChallenge } from "@/lib/chain/wallet-proof";

// Linking a wallet decides where someone is paid, and whose public record they show. So it takes a signature.
describe("proving a wallet is yours", () => {
  const wallet = Keypair.random();
  const me = "user-1";
  const sign = (xdr: string, by = wallet) => {
    const tx = TransactionBuilder.fromXdr(xdr, TESTNET.networkPassphrase) as Transaction;
    tx.sign(by);
    return tx.toXdr();
  };

  it("accepts the wallet's own signature on our challenge", () => {
    expect(provesWallet(me, wallet.publicKey(), sign(walletChallenge(me, wallet.publicKey())))).toBe(true);
  });

  it("asks for something that can never be a real transaction", () => {
    const tx = TransactionBuilder.fromXdr(walletChallenge(me, wallet.publicKey()), TESTNET.networkPassphrase) as Transaction;
    expect(tx.sequence).toBe("0"); // no account can ever be at this sequence number
    expect(tx.operations.map((o) => o.type)).toEqual(["manageData"]);
  });

  it("refuses anyone else's signature, another person's challenge, an old one and no signature", () => {
    const address = wallet.publicKey();
    const challenge = walletChallenge(me, address);
    expect(provesWallet(me, address, sign(challenge, Keypair.random()))).toBe(false);
    expect(provesWallet("user-2", address, sign(challenge))).toBe(false);
    expect(provesWallet(me, address, sign(challenge), new Date(Date.now() + 11 * 60_000))).toBe(false);
    expect(provesWallet(me, address, challenge)).toBe(false);
    const other = Keypair.random();
    expect(provesWallet(me, address, sign(walletChallenge(me, other.publicKey()), other))).toBe(false);
    expect(provesWallet(me, address, "nonsense")).toBe(false);
  });
});
