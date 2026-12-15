import { z } from "zod";
import { getDb } from "@/lib/db";
import { apiUser } from "@/lib/auth/guards";
import { p256Point, verifyRegistration } from "@/lib/auth/passkeys";
import { getChain } from "@/lib/chain";
import { addSigner, connectWallet, createSmartAccount, fundTestAccount, removeSigner } from "@/lib/chain/accounts";
import { body, route } from "@/lib/http";

const label = z.string().trim().min(1).max(40);
const Action = z.discriminatedUnion("action", [
  // The browser has just made a passkey and deployed a smart account it controls. We check both before linking.
  z.object({ action: z.literal("create_smart"), label, address: z.string().max(200), response: z.record(z.string(), z.unknown()) }),
  // The browser has just made a passkey; it becomes a sign-in passkey and a signer on the smart account.
  z.object({ action: z.literal("add_passkey"), label, response: z.record(z.string(), z.unknown()) }),
  z.object({ action: z.literal("remove_signer"), id: z.string().uuid() }),
  z.object({ action: z.literal("link_wallet"), address: z.string().max(200) }),
  z.object({ action: z.literal("fund_test"), id: z.string().uuid() }),
]);

export const POST = route(async (req) => {
  const user = await apiUser();
  const db = await getDb();
  const a = Action.parse(await body(req));
  switch (a.action) {
    case "create_smart": {
      const { id, publicKey } = await verifyRegistration(db, user, a.response as never, a.label);
      const account = await createSmartAccount(db, await getChain(), user.id, { address: a.address, label: a.label, credentialId: id, publicKey: p256Point(publicKey) });
      return { ok: true, address: account.address };
    }
    case "add_passkey": {
      const { id: ref } = await verifyRegistration(db, user, a.response as never, a.label);
      const { tx } = await addSigner(db, await getChain(), user.id, { kind: "passkey", label: a.label, ref });
      return { ok: true, tx: tx.hash };
    }
    case "remove_signer": {
      const tx = await removeSigner(db, await getChain(), user.id, a.id);
      return { ok: true, tx: tx.hash };
    }
    case "link_wallet":
      await connectWallet(db, user.id, a.address);
      return { ok: true };
    case "fund_test": {
      const tx = await fundTestAccount(db, await getChain(), user.id, a.id);
      return { ok: true, tx: tx.hash };
    }
  }
});
