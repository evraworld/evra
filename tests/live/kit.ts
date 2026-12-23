import { Keypair, TransactionBuilder, contract, hash } from "@stellar/stellar-sdk";
import { USDC } from "@/lib/chain/deal-contract";
import type { StellarWallet } from "@/lib/chain/wallet";
import { MemoryStorage, SmartAccountKit, type SmartAccountConfig, type StorageAdapter } from "smart-account-kit";
import { KIT_CONFIG } from "@/lib/chain/device";
import { TESTNET } from "@/lib/chain/testnet";

export const ORIGIN = "http://localhost:3000";

/** The Smart Account Kit as the browser sets it up: a software passkey, no stored session, and fees paid from a one-time Friendbot address. */
export async function testKit(webAuthn: NonNullable<SmartAccountConfig["webAuthn"]>, storage: StorageAdapter = new MemoryStorage(), from?: Keypair) {
  const payer = from ?? Keypair.random();
  if (!from && !(await fetch(`${TESTNET.friendbot}?addr=${payer.publicKey()}`)).ok) throw new Error("Friendbot didn't answer.");
  return new SmartAccountKit({
    ...KIT_CONFIG,
    deployerSecret: payer.secret(),
    storage,
    rpId: "localhost",
    allowedOrigins: [ORIGIN],
    webAuthn,
  });
}

const NET = { rpcUrl: TESTNET.rpcUrl, networkPassphrase: TESTNET.networkPassphrase };

/** A new classic account with free test XLM. */
export async function friendbot() {
  const key = Keypair.random();
  if (!(await fetch(`${TESTNET.friendbot}?addr=${key.publicKey()}`)).ok) throw new Error("Friendbot didn't answer.");
  return key;
}

/** Makes test USDC on a practice deployment, whose issuer this test holds. Test files share that issuer, so one may have to wait its turn. */
export async function mint(issuerSecret: string, to: string, cents: number) {
  const issuer = Keypair.fromSecret(issuerSecret);
  const usdc = await contract.Client.from<{ mint(a: { to: string; amount: bigint }): Promise<{ signAndSend(): Promise<unknown> }> }>({ ...NET, ...contract.basicNodeSigner(issuer, NET.networkPassphrase), publicKey: issuer.publicKey(), contractId: USDC });
  for (let tries = 1; ; tries++) {
    try {
      return await (await usdc.mint({ to, amount: BigInt(cents) * 100_000n })).signAndSend();
    } catch (e) {
      if (tries === 4) throw e;
      await new Promise((r) => setTimeout(r, 7_000));
    }
  }
}

/** A Stellar wallet app in software: it signs what it is given, the way Stellar Wallets Kit hands it over. */
export const softWallet = (key: Keypair): StellarWallet => ({
  async signTransaction(xdr, o) {
    const tx = TransactionBuilder.fromXdr(xdr, o.networkPassphrase);
    tx.sign(key);
    return { signedTxXdr: tx.toXdr() };
  },
  signAuthEntry: async (entry) => ({ signedAuthEntry: Buffer.from(key.sign(hash(Buffer.from(entry, "base64")))).toString("base64") }),
});
