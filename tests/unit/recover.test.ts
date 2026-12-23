import { describe, expect, it, vi } from "vitest";
import type { EscrowOnChain } from "@/lib/chain";
import { encodeAddress } from "@/lib/chain/address";
import { accountFrom, deviceCredential, readRecoveryDetails, type DeviceAccount } from "@/lib/chain/device";
import { stepsNow } from "@/lib/chain/escrow";
import { accountHere } from "@/lib/chain/wallet";

const device = vi.hoisted(() => ({ kept: [] as unknown[] }));
vi.mock("smart-account-kit", () => ({ IndexedDBStorage: class { getAll = async () => device.kept; } }));

const [mine, other] = [1, 2].map((n) => encodeAddress("contract", new Uint8Array(32).fill(n)));
const hash = "ab".repeat(32);
const birth = { credentialId: "phone", wasmHash: hash, txHash: hash, ledger: 5, constructorArgsHash: hash };
const passkeys = [{ id: "phone", key: "04" + "11".repeat(64), rule: 0 }, { id: "laptop", key: "04" + "22".repeat(64), rule: 3 }];

describe("signing without asking EVRA who you are", () => {
  it("uses what the device kept when it last signed", () => {
    const [phone, laptop] = passkeys;
    expect(accountFrom(deviceCredential({ address: mine, birth }, phone))).toEqual({ address: mine, birth, passkeys: [phone] });
    // A backup device never learns which passkey made the account, and doesn't need to.
    expect(accountFrom(deviceCredential({ address: mine, birth }, laptop))).toEqual({ address: mine, birth: { ...birth, credentialId: "" }, passkeys: [laptop] });
  });

  it("uses the newest passkey on a device that was removed and added again", async () => {
    const [phone, laptop] = passkeys.map((p, i) => ({ ...deviceCredential({ address: mine, birth }, p), createdAt: i + 1 }));
    for (const kept of [[phone, laptop], [laptop, phone]]) {
      device.kept = kept;
      expect(await accountHere(mine, "")).toMatchObject({ passkeys: [passkeys[1]] });
    }
    await expect(accountHere(other, "")).rejects.toThrow(/hasn't signed for that account/);
  });

  it("takes recovery details on a new device, and only for the right account", () => {
    const details: DeviceAccount = { address: mine, birth, passkeys };
    expect(readRecoveryDetails(` ${JSON.stringify(details)}\n`, mine)).toEqual(details);
    expect(() => readRecoveryDetails(JSON.stringify(details), other)).toThrow(/another account/);
    for (const bad of ["", "hello", "{}", JSON.stringify({ address: mine })]) expect(() => readRecoveryDetails(bad, mine)).toThrow(/aren't recovery details/);
  });
});

describe("what each side can do now", () => {
  const at = (days: number) => new Date(Date.UTC(2026, 11, 1 + days));
  const deal = (over: Partial<EscrowOnChain>): EscrowOnChain => ({
    contractId: mine, funder: mine, receiver: other, amountCents: 10_000, heldCents: 10_000, state: "funded", deliveredAt: null, onTime: false, changesAsked: 0, approvedAt: null, approvedBy: null, disputedAt: null, disputedBy: null, paidCents: 0,
    terms: { reviewSecs: 3 * 86_400, disputeSecs: 7 * 86_400, killFeeCents: 2_000, deliverBy: at(30), changes: 1 },
    ...over,
  });

  it("follows the contract's rules, by the clock", () => {
    expect(stepsNow(deal({}), at(1))).toEqual({ brand: ["approve", "dispute"], creator: ["deliver", "dispute"], anyone: [] });
    const delivered = deal({ state: "delivered", deliveredAt: at(1) });
    expect(stepsNow(delivered, at(2))).toEqual({ brand: ["request_changes", "approve", "dispute"], creator: ["dispute"], anyone: [] });
    expect(stepsNow(delivered, at(4))).toEqual({ brand: ["approve"], creator: ["approve", "dispute"], anyone: [] });
    expect(stepsNow(deal({ ...delivered, changesAsked: 1 }), at(2)).brand).toEqual(["approve", "dispute"]);
    expect(stepsNow(deal({ state: "approved", approvedBy: "brand" }), at(2))).toEqual({ brand: [], creator: ["release"], anyone: [] });
    expect(stepsNow(deal({ state: "disputed", disputedAt: at(1) }), at(2)).anyone).toEqual([]);
    expect(stepsNow(deal({ state: "disputed", disputedAt: at(1) }), at(8)).anyone).toEqual(["apply_default"]);
    expect(stepsNow(deal({ state: "released", heldCents: 0 }), at(2))).toEqual({ brand: [], creator: [], anyone: [] });
  });
});
