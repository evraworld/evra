import { z } from "zod";
import { getDb } from "@/lib/db";
import { apiUser, HttpError } from "@/lib/auth/guards";
import { endOtherSessions } from "@/lib/auth/session";
import { p256Point, signOutOthers, verifyRegistration } from "@/lib/auth/passkeys";
import { getChain } from "@/lib/chain";
import { addSigner, confirmPasskeyAdded, confirmSignerRemoved, connectWallet, createSmartAccount, disconnectWallet, fundTestAccount, removeSigner } from "@/lib/chain/accounts";
import { isAddress } from "@/lib/chain/address";
import { onTestnet } from "@/lib/chain/testnet";
import { provesWallet, walletChallenge } from "@/lib/chain/wallet-proof";
import { body, route } from "@/lib/http";

const label = z.string().trim().min(1).max(40);
const hash = z.string().regex(/^[0-9a-f]{64}$/);
// A smart account's public creation record, as the device that created it reports it.
const birth = z.object({ credentialId: z.string().min(1).max(1024), wasmHash: hash, txHash: hash, ledger: z.number().int().positive(), constructorArgsHash: hash });
const Action = z.discriminatedUnion("action", [
  // The browser has just made a passkey and deployed a smart account it controls. We check both before linking.
  z.object({ action: z.literal("create_smart"), label, address: z.string().max(200), birth, response: z.record(z.string(), z.unknown()) }),
  // The browser has just made a passkey; it becomes a sign-in passkey and a signer on the smart account.
  // On testnet the device has already signed that change (and a removal) on chain, and we confirm it there.
  z.object({ action: z.literal("add_passkey"), label, response: z.record(z.string(), z.unknown()) }),
  z.object({ action: z.literal("remove_signer"), id: z.string().uuid() }),
  // On testnet a wallet is linked in two calls: the first answers with something for it to sign, the second brings that back.
  z.object({ action: z.literal("link_wallet"), address: z.string().max(200), signed: z.string().max(5_000).optional() }),
  z.object({ action: z.literal("unlink_wallet") }),
  z.object({ action: z.literal("fund_test"), id: z.string().uuid() }),
  z.object({ action: z.literal("sign_out_others") }),
]);

export const POST = route(async (req) => {
  const user = await apiUser();
  const db = await getDb();
  const a = Action.parse(await body(req));
  switch (a.action) {
    case "create_smart": {
      const { id, publicKey } = await verifyRegistration(db, user, a.response as never, a.label);
      const account = await createSmartAccount(db, await getChain(), user.id, { address: a.address, label: a.label, credentialId: id, publicKey: p256Point(publicKey), birth: a.birth });
      return { ok: true, address: account.address };
    }
    case "add_passkey": {
      const { id: ref, publicKey } = await verifyRegistration(db, user, a.response as never, a.label);
      if (onTestnet()) {
        await confirmPasskeyAdded(db, await getChain(), user.id, { label: a.label, credentialId: ref, publicKey: p256Point(publicKey) });
        return { ok: true };
      }
      const { tx } = await addSigner(db, await getChain(), user.id, { kind: "passkey", label: a.label, ref });
      return { ok: true, tx: tx.hash };
    }
    case "remove_signer": {
      if (onTestnet()) {
        await confirmSignerRemoved(db, await getChain(), user.id, a.id);
        await endOtherSessions(db, user.id);
        return { ok: true };
      }
      const tx = await removeSigner(db, await getChain(), user.id, a.id);
      // Sessions don't say which device they are on, so a lost one is signed out by signing out all others.
      await endOtherSessions(db, user.id);
      return { ok: true, tx: tx.hash };
    }
    case "link_wallet":
      if (onTestnet()) {
        if (!isAddress(a.address, "account")) throw new HttpError(400, "That isn't a wallet address.");
        if (!a.signed) return { sign: walletChallenge(user.id, a.address) };
        if (!provesWallet(user.id, a.address, a.signed)) throw new HttpError(400, "That wallet didn't confirm it's yours. Try again.");
      }
      await connectWallet(db, user.id, a.address);
      return { ok: true };
    case "unlink_wallet":
      await disconnectWallet(db, user.id);
      return { ok: true };
    case "fund_test": {
      const tx = await fundTestAccount(db, await getChain(), user.id, a.id);
      return { ok: true, tx: tx.hash };
    }
    case "sign_out_others":
      await signOutOthers(db, user.id);
      return { ok: true };
  }
});
