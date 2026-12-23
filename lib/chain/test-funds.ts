import { Address, Asset, BASE_FEE, Contract, Operation, TransactionBuilder, nativeToScVal, rpc } from "@stellar/stellar-sdk";
import { USDC, submit, toStroops, twice } from "./deal-contract";
import { TESTNET } from "./testnet";
import { oneTimePayer, type Signer } from "./wallet";

// Browser only. Test money for a new account, with nobody lending it: Friendbot makes free test XLM, and
// testnet's own exchange sells Circle's test USDC for it.

const usdc = new Asset("USDC", TESTNET.usdcIssuer);

/** Buys test USDC for an account that already holds test XLM. Opens a USDC trustline first, which a classic account needs. */
export const buyUsdc = (account: string, cents: number) => [
  Operation.changeTrust({ asset: usdc }),
  // The most it may cost is far above the going rate, so a moved price doesn't stop it. The XLM is free.
  Operation.pathPaymentStrictReceive({ sendAsset: Asset.native(), sendMax: "5000", destination: account, destAsset: usdc, destAmount: (cents / 100).toFixed(2), path: [] }),
];

const FAILED = "Testnet's exchange couldn't sell test USDC just now. Nothing changed. Try again in a minute.";

async function build(server: rpc.Server, from: string, ...ops: ReturnType<typeof buyUsdc>) {
  const tx = new TransactionBuilder(await twice(() => server.getAccount(from)), { fee: BASE_FEE, networkPassphrase: TESTNET.networkPassphrase }).setTimeout(300);
  return ops.reduce((t, op) => t.addOperation(op), tx).build();
}

/** Fills a smart account with test USDC. A one-time address buys it and passes it on, because a smart account can't trade. */
export async function fundSmartAccount(to: string, cents = 100_000) {
  const server = new rpc.Server(TESTNET.rpcUrl);
  const payer = await oneTimePayer();
  const buy = await build(server, payer.publicKey(), ...buyUsdc(payer.publicKey(), cents));
  buy.sign(payer);
  await submit(server, buy, FAILED);
  const pass = await build(server, payer.publicKey(), new Contract(USDC).call("transfer", new Address(payer.publicKey()).toScVal(), new Address(to).toScVal(), nativeToScVal(toStroops(cents), { type: "i128" })));
  const ready = await twice(() => server.prepareTransaction(pass));
  ready.sign(payer);
  return submit(server, ready, FAILED);
}

/** Fills a Stellar wallet with test XLM, if it is new, and test USDC. The wallet signs for the USDC itself. */
export async function fundWallet(me: Signer, cents = 100_000) {
  const server = new rpc.Server(TESTNET.rpcUrl);
  const exists = await server.getAccount(me.address).then(() => true, () => false);
  if (!exists && !(await fetch(`${TESTNET.friendbot}?addr=${me.address}`)).ok) throw new Error("The testnet faucet didn't answer. Try again in a minute.");
  return submit(server, await me.seal(await build(server, me.address, ...buyUsdc(me.address, cents))), FAILED);
}
