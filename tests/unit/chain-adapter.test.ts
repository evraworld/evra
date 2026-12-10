import { describe, expect, it } from "vitest";
import { getChain, type ChainAdapter } from "@/lib/chain";
import { simulatedChain } from "@/lib/chain/simulated";

const G = "GA7QYNF7SOWQ3GLR2BGMZEHXAVIRZA4KVWLTJJFC7MGXUA74P7UJVSGZ";
const C = "CA3D5KRYM6CB7OWQ6TWYRR3Z4T7GNZLKERYNZGGA5SOAOPIFY6YQGAXE";

// The behaviour every ChainAdapter must show. The Stellar testnet adapter will run this same suite.
function adapterContract(name: string, make: () => ChainAdapter) {
  describe(`${name} adapter`, () => {
    it("is on testnet", () => {
      expect(make().network).toBe("testnet");
    });

    it("knows nothing about an unfunded address", async () => {
      const chain = make();
      expect(await chain.account(G)).toBeNull();
      expect(await chain.balances(G)).toEqual({ xlm: "0", usdcCents: 0 });
    });

    it("funds a test account once and reports its balances", async () => {
      const chain = make();
      const ref = await chain.fundTestAccount(C);
      expect(ref.hash).toMatch(/^[0-9a-f]{64}$/);
      expect(ref.ledger).toBeGreaterThan(0);
      expect(await chain.account(C)).toMatchObject({ address: C, kind: "smart" });
      const b = await chain.balances(C);
      expect(Number(b.xlm)).toBeGreaterThan(0);
      expect(b.usdcCents).toBeGreaterThan(0);
      await expect(chain.fundTestAccount(C)).rejects.toThrow(/already funded/);
    });

    it("adds and removes signers, but never the last one", async () => {
      const chain = make();
      await chain.fundTestAccount(C);
      await chain.addSigner(C, { id: "cred-phone", label: "Phone", kind: "passkey" });
      const backup = await chain.addSigner(C, { id: G, label: "Backup", kind: "wallet" });
      expect(backup.hash).toMatch(/^[0-9a-f]{64}$/);
      expect((await chain.account(C))?.signers.map((s) => s.id)).toEqual(["cred-phone", G]);
      await expect(chain.addSigner(C, { id: G, label: "Again", kind: "wallet" })).rejects.toThrow(/already on the account/);
      await chain.removeSigner(C, "cred-phone");
      await expect(chain.removeSigner(C, G)).rejects.toThrow(/at least one signer/);
      expect((await chain.account(C))?.signers.map((s) => s.id)).toEqual([G]);
    });

    it("funds an escrow from the funder's test USDC and reads it back", async () => {
      const chain = make();
      await chain.fundTestAccount(C);
      const before = (await chain.balances(C)).usdcCents;
      const { contractId, tx } = await chain.fundEscrow({ funder: C, receiver: G, amountCents: 25_000, dealRef: "deal-1" });
      expect(tx.hash).toMatch(/^[0-9a-f]{64}$/);
      expect(contractId).toMatch(/^C[A-Z2-7]{55}$/);
      expect((await chain.balances(C)).usdcCents).toBe(before - 25_000);
      expect(await chain.escrow(contractId)).toEqual({ contractId, funder: C, receiver: G, amountCents: 25_000, heldCents: 25_000, deliveredAt: null });
    });

    it("marks an escrow delivered once, without moving the money", async () => {
      const chain = make();
      await chain.fundTestAccount(C);
      const { contractId } = await chain.fundEscrow({ funder: C, receiver: G, amountCents: 25_000, dealRef: "deal-1" });
      const ref = await chain.markDelivered(contractId);
      expect(ref.hash).toMatch(/^[0-9a-f]{64}$/);
      expect(await chain.escrow(contractId)).toMatchObject({ heldCents: 25_000, deliveredAt: ref.at });
      await expect(chain.markDelivered(contractId)).rejects.toThrow(/already marked/);
      await expect(chain.markDelivered(C)).rejects.toThrow(/No escrow/);
    });

    it("refuses an escrow the funder can't cover, or for nothing", async () => {
      const chain = make();
      await expect(chain.fundEscrow({ funder: C, receiver: G, amountCents: 1, dealRef: "d" })).rejects.toThrow(/Not enough test USDC/);
      await chain.fundTestAccount(C);
      await expect(chain.fundEscrow({ funder: C, receiver: G, amountCents: 0, dealRef: "d" })).rejects.toThrow(/positive amount/);
      await expect(chain.fundEscrow({ funder: C, receiver: "nope", amountCents: 100, dealRef: "d" })).rejects.toThrow(/Not a Stellar address/);
      expect(await chain.escrow(C)).toBeNull();
    });

    it("keeps signers on smart accounts only", async () => {
      const chain = make();
      await expect(chain.addSigner(G, { id: "cred", label: "Phone", kind: "passkey" })).rejects.toThrow(/smart account/);
      await expect(chain.removeSigner(G, "cred")).rejects.toThrow(/smart account/);
    });

    it("rejects anything that isn't a Stellar address", async () => {
      const chain = make();
      await expect(chain.balances("not-an-address")).rejects.toThrow(/Not a Stellar address/);
      await expect(chain.fundTestAccount(G.toLowerCase())).rejects.toThrow(/Not a Stellar address/);
    });
  });
}

adapterContract("simulated", () => simulatedChain());

describe("simulated adapter", () => {
  it("gives the same hashes for the same run", async () => {
    const at = new Date("2026-12-01T00:00:00Z");
    const run = async () => {
      const chain = simulatedChain(() => at);
      return [await chain.fundTestAccount(G), await chain.fundTestAccount(C)];
    };
    expect(await run()).toEqual(await run());
  });

  it("is the one adapter the app gets", async () => {
    expect(await getChain()).toBe(await getChain());
    expect((await getChain()).network).toBe("testnet");
  });

  it("reports a G address as a wallet account", async () => {
    const chain = simulatedChain();
    await chain.fundTestAccount(G);
    expect((await chain.account(G))?.kind).toBe("wallet");
  });
});
