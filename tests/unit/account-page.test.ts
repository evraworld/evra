import { renderToStaticMarkup } from "react-dom/server";
import { eq } from "drizzle-orm";
import { expect, it, vi } from "vitest";
import AccountPage from "@/app/(app)/me/account/page";
import { createSession } from "@/lib/auth/session";
import { linkAccount } from "@/lib/chain/accounts";
import { encodeAddress } from "@/lib/chain/address";
import { getDb } from "@/lib/db";
import { dealEscrows, users } from "@/lib/db/schema";
import { findOrCreateUser } from "@/lib/users";

const jar = vi.hoisted(() => new Map<string, string>());
vi.mock("next/headers", () => ({ cookies: async () => ({ get: (k: string) => (jar.has(k) ? { value: jar.get(k)! } : undefined), set: (k: string, v: string) => void jar.set(k, v) }) }));
vi.mock("next/navigation", () => ({ useRouter: () => ({}), redirect: (to: string) => Promise.reject(new Error(`sent to ${to}`)) }));
// Stellar is down: every question to it fails.
vi.mock("@/lib/chain", () => ({ getChain: async () => new Proxy({}, { get: (_, k) => (k === "then" ? undefined : () => Promise.reject(new Error("fetch failed"))) }) }));

it("still opens the Account page when Stellar doesn't answer, and says so", async () => {
  vi.stubEnv("NEXT_PUBLIC_EVRA_CHAIN", "testnet");
  const db = await getDb();
  const { user } = await findOrCreateUser(db, "outage@example.com");
  await db.update(users).set({ role: "creator", onboardedAt: new Date() }).where(eq(users.id, user.id));
  const [address, brand, contractId] = [1, 2, 3].map((n) => encodeAddress("contract", new Uint8Array(32).fill(n)));
  await linkAccount(db, user.id, { address, kind: "smart", signers: [{ kind: "passkey", label: "Phone", ref: "phone" }] });
  await db.insert(dealEscrows).values({ dealId: crypto.randomUUID(), contractId, funder: brand, receiver: address, state: "unfunded", amountCents: 100, reviewWindowSecs: 1, disputeWindowSecs: 1, killFeeCents: 0, deliverBy: new Date() });
  await createSession(db, user.id);

  const html = renderToStaticMarkup(await AccountPage());
  expect(html).toContain(address);
  expect(html).toContain("couldn&#x27;t read the balance");
  // Whether a deal pays into it is unknown, so removing it isn't offered.
  expect(html).not.toContain("Remove this account");
});
