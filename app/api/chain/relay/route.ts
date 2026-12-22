import { z } from "zod";
import { apiUser, HttpError } from "@/lib/auth/guards";
import { TESTNET, onTestnet } from "@/lib/chain/testnet";
import { body, route } from "@/lib/http";

// Passes a transaction the person has already signed in their browser on to the fee relayer, and
// returns its answer untouched. The relayer refuses calls from web pages, so the browser can't reach
// it directly. Nothing is signed, changed or stored here, and this server holds no fee account.

const xdr = z.string().min(1).max(200_000);
const Payload = z.union([z.strictObject({ func: xdr, auth: z.array(xdr).max(20) }), z.strictObject({ xdr })]);

export const POST = route(async (req) => {
  await apiUser();
  if (!onTestnet()) throw new HttpError(404, "Not found.");
  const payload = Payload.parse(await body(req));
  const res = await fetch(TESTNET.relayerUpstream, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(120_000),
  });
  return new Response(await res.text(), { status: res.status, headers: { "content-type": res.headers.get("content-type") ?? "application/json" } });
});
