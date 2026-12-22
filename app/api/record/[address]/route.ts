import { HttpError } from "@/lib/auth/guards";
import { getChain } from "@/lib/chain";
import { addressKind } from "@/lib/chain/address";
import { TESTNET } from "@/lib/chain/testnet";
import { route } from "@/lib/http";

type Ctx = { params: Promise<{ address: string }> };

// Any app can read a deal record here, from a browser too, without an account. The contract is the source and
// can be read directly (contracts/README.md); this only saves the caller from speaking to Stellar.
export const GET = route<Ctx>(async (_req, { params }) => {
  const { address } = await params;
  if (!addressKind(address)) throw new HttpError(404, "That isn't a Stellar address.");
  const chain = await getChain();
  const record = await chain.record(address);
  return Response.json({ address, network: chain.network, contract: chain.deviceSigns ? TESTNET.dealTerms : null, ...record }, { headers: { "access-control-allow-origin": "*", "cache-control": "public, max-age=30" } });
});
